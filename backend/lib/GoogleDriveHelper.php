<?php
/**
 * Google Drive Helper — Lightweight PHP class for Google Drive API
 * Uses Service Account + JWT for server-to-server auth (no Composer needed)
 */

class GoogleDriveHelper {
    private $credentialsPath;
    private $credentials;
    private $accessToken;
    private $tokenExpiry = 0;
    private $folderId; // Root folder for content uploads

    public function __construct($credentialsPathOrToken, $folderId = null, $isDirectToken = false) {
        if ($isDirectToken) {
            $this->accessToken = $credentialsPathOrToken;
            $this->tokenExpiry = time() + 3600; // Assume valid for the session
        } else {
            $this->credentialsPath = $credentialsPathOrToken;
            $this->credentials = json_decode(file_get_contents($credentialsPathOrToken), true);
            if (!$this->credentials) {
                throw new Exception('Invalid service account credentials file');
            }
        }
        $this->folderId = $folderId;
    }

    /**
     * Create a JWT and exchange it for an access token
     */
    public function getAccessToken() {
        if ($this->accessToken && time() < $this->tokenExpiry) {
            return $this->accessToken;
        }

        if (isset($this->credentials['refresh_token'])) {
            return $this->getAccessTokenFromRefresh();
        }

        $header = $this->base64url(json_encode([
            'alg' => 'RS256',
            'typ' => 'JWT'
        ]));

        $now = time();
        $claims = $this->base64url(json_encode([
            'iss'   => $this->credentials['client_email'],
            'scope' => 'https://www.googleapis.com/auth/drive',
            'aud'   => $this->credentials['token_uri'],
            'exp'   => $now + 3600,
            'iat'   => $now,
        ]));

        $signatureInput = "$header.$claims";
        $privateKey = openssl_pkey_get_private($this->credentials['private_key']);
        if (!$privateKey) {
            throw new Exception('Invalid private key in service account credentials');
        }

        openssl_sign($signatureInput, $signature, $privateKey, OPENSSL_ALGO_SHA256);
        $jwt = "$signatureInput." . $this->base64url($signature);

        // Exchange JWT for access token
        $ch = curl_init($this->credentials['token_uri']);
        curl_setopt_array($ch, [
            CURLOPT_POST           => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POSTFIELDS     => http_build_query([
                'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                'assertion'  => $jwt,
            ]),
            CURLOPT_HTTPHEADER     => ['Content-Type: application/x-www-form-urlencoded'],
            CURLOPT_SSL_VERIFYPEER => false,
        ]);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        $data = json_decode($response, true);
        if ($httpCode !== 200 || !isset($data['access_token'])) {
            throw new Exception('Failed to get access token: ' . ($data['error_description'] ?? $response));
        }

        $this->accessToken = $data['access_token'];
        $this->tokenExpiry = $now + ($data['expires_in'] ?? 3600) - 60;

        return $this->accessToken;
    }

    /**
     * Get access token using a Refresh Token
     */
    private function getAccessTokenFromRefresh() {
        $ch = curl_init('https://oauth2.googleapis.com/token');
        curl_setopt_array($ch, [
            CURLOPT_POST           => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POSTFIELDS     => http_build_query([
                'client_id'     => $this->credentials['client_id'],
                'client_secret' => $this->credentials['client_secret'],
                'refresh_token' => $this->credentials['refresh_token'],
                'grant_type'    => 'refresh_token',
            ]),
            CURLOPT_HTTPHEADER     => ['Content-Type: application/x-www-form-urlencoded'],
            CURLOPT_SSL_VERIFYPEER => false,
        ]);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        $data = json_decode($response, true);
        if ($httpCode !== 200 || !isset($data['access_token'])) {
            throw new Exception('Failed to refresh access token: ' . ($data['error_description'] ?? $response));
        }

        $this->accessToken = $data['access_token'];
        $this->tokenExpiry = time() + ($data['expires_in'] ?? 3600) - 60;

        return $this->accessToken;
    }

    /**
     * Upload a file to Google Drive
     * @return array{id: string, name: string, webViewLink: string, webContentLink: string}
     */
    public function uploadFile($filePath, $fileName, $mimeType, $parentFolderId = null) {
        $token = $this->getAccessToken();
        $folderId = $parentFolderId ?: $this->folderId;

        // Multipart upload (metadata + file content)
        $metadata = json_encode([
            'name'    => $fileName,
            'parents' => $folderId ? [$folderId] : [],
        ]);

        $boundary = '===content_tracker_boundary===';
        $body  = "--$boundary\r\n";
        $body .= "Content-Type: application/json; charset=UTF-8\r\n\r\n";
        $body .= "$metadata\r\n";
        $body .= "--$boundary\r\n";
        $body .= "Content-Type: $mimeType\r\n\r\n";
        $body .= file_get_contents($filePath) . "\r\n";
        $body .= "--$boundary--";

        $ch = curl_init('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,webContentLink');
        curl_setopt_array($ch, [
            CURLOPT_POST           => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POSTFIELDS     => $body,
            CURLOPT_HTTPHEADER     => [
                "Authorization: Bearer $token",
                "Content-Type: multipart/related; boundary=$boundary",
                "Content-Length: " . strlen($body),
            ],
            CURLOPT_SSL_VERIFYPEER => false,
        ]);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        $data = json_decode($response, true);
        if ($httpCode !== 200 || !isset($data['id'])) {
            throw new Exception('Drive upload failed: ' . ($data['error']['message'] ?? $response));
        }

        // Make file publicly viewable
        $this->setPublicPermission($data['id']);

        // Get direct thumbnail/view links
        $data['thumbnailLink'] = "https://drive.google.com/thumbnail?id={$data['id']}&sz=w400";
        $data['directLink'] = "https://drive.google.com/uc?id={$data['id']}&export=view";
        $data['embedLink'] = "https://drive.google.com/file/d/{$data['id']}/preview";

        return $data;
    }

    /**
     * Start a RESUMABLE upload session — returns a "session URI" that the browser
     * PUTs the file bytes to DIRECTLY (bytes never touch this host). This is what
     * enables direct-to-Drive uploads for large files without local storage.
     *
     * @param string      $name     File name on Drive
     * @param string      $mime     MIME type
     * @param int         $size     File size in bytes (X-Upload-Content-Length)
     * @param string|null $parentId Target folder (null = root/default folder)
     * @param string|null $origin   ⚠️ Browser Origin (e.g. https://content.tracker.prima49.com).
     *                              REQUIRED so Google enables CORS on the session URI,
     *                              otherwise the browser PUT gets blocked by CORS.
     * @return string session URI
     */
    public function initResumable($name, $mime, $size, $parentId = null, $origin = null) {
        $token  = $this->getAccessToken();
        $folder = ($parentId ?: $this->folderId);

        $metadata = ['name' => $name, 'mimeType' => $mime];
        if ($folder) {
            $metadata['parents'] = [$folder];
        }
        $body = json_encode($metadata, JSON_UNESCAPED_UNICODE);

        $headers = [
            "Authorization: Bearer $token",
            'Content-Type: application/json; charset=UTF-8',
            'X-Upload-Content-Type: ' . $mime,
            'X-Upload-Content-Length: ' . $size,
        ];
        if ($origin) {
            $headers[] = 'Origin: ' . $origin;
        }

        $ch = curl_init('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true&fields=id');
        curl_setopt_array($ch, [
            CURLOPT_POST           => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HEADER         => true, // need response headers to read Location
            CURLOPT_POSTFIELDS     => $body,
            CURLOPT_HTTPHEADER     => $headers,
            CURLOPT_SSL_VERIFYPEER => false,
            CURLOPT_TIMEOUT        => 20,
        ]);
        $resp       = curl_exec($ch);
        $code       = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $headerSize = curl_getinfo($ch, CURLINFO_HEADER_SIZE);
        curl_close($ch);

        if ($code < 200 || $code >= 300) {
            $bodyPart = substr($resp, $headerSize);
            throw new Exception('Failed to start upload session (HTTP ' . $code . '): ' . $bodyPart);
        }

        $respHeaders = substr($resp, 0, $headerSize);
        if (preg_match('/^location:\s*(\S+)/im', $respHeaders, $m)) {
            return trim($m[1]);
        }
        throw new Exception('No session URI in Google response');
    }

    /**
     * After the browser finished the resumable PUT → set "anyone with link can view"
     * and return the standard set of links for the file.
     *
     * @return array{id:string, view:string, embed:string, thumb:string, download:string}
     */
    public function finalize($fileId) {
        $this->setPublicPermission($fileId);
        return [
            'id'       => $fileId,
            'view'     => "https://drive.google.com/file/d/$fileId/view",
            'embed'    => "https://drive.google.com/file/d/$fileId/preview",
            'thumb'    => "https://drive.google.com/thumbnail?id=$fileId&sz=w400",
            'download' => "https://drive.google.com/uc?id=$fileId&export=download",
        ];
    }

    /**
     * Set a file to be publicly viewable (anyone with the link)
     */
    private function setPublicPermission($fileId) {
        $token = $this->getAccessToken();

        $ch = curl_init("https://www.googleapis.com/drive/v3/files/$fileId/permissions");
        curl_setopt_array($ch, [
            CURLOPT_POST           => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POSTFIELDS     => json_encode([
                'role' => 'reader',
                'type' => 'anyone',
            ]),
            CURLOPT_HTTPHEADER     => [
                "Authorization: Bearer $token",
                "Content-Type: application/json",
            ],
            CURLOPT_SSL_VERIFYPEER => false,
        ]);

        curl_exec($ch);
        curl_close($ch);
    }

    /**
     * Create a folder in Google Drive
     * @return string Folder ID
     */
    public function createFolder($folderName, $parentId = null) {
        $token = $this->getAccessToken();

        $metadata = [
            'name'     => $folderName,
            'mimeType' => 'application/vnd.google-apps.folder',
        ];
        if ($parentId) {
            $metadata['parents'] = [$parentId];
        }

        $ch = curl_init('https://www.googleapis.com/drive/v3/files?fields=id,name');
        curl_setopt_array($ch, [
            CURLOPT_POST           => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POSTFIELDS     => json_encode($metadata),
            CURLOPT_HTTPHEADER     => [
                "Authorization: Bearer $token",
                "Content-Type: application/json",
            ],
            CURLOPT_SSL_VERIFYPEER => false,
        ]);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        $data = json_decode($response, true);
        if ($httpCode !== 200 || !isset($data['id'])) {
            throw new Exception('Failed to create folder: ' . ($data['error']['message'] ?? $response));
        }

        return $data['id'];
    }

    /**
     * Find a folder by name
     * @return string|null Folder ID if found, null otherwise
     */
    public function findFolderByName($folderName, $parentId = null) {
        $token = $this->getAccessToken();

        $escapedName = str_replace("'", "\\'", $folderName);
        $q = "mimeType='application/vnd.google-apps.folder' and name='{$escapedName}' and trashed=false";
        if ($parentId) {
            $q .= " and '{$parentId}' in parents";
        }

        $ch = curl_init('https://www.googleapis.com/drive/v3/files?q=' . urlencode($q) . '&fields=files(id,name)');
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER     => [
                "Authorization: Bearer $token",
            ],
            CURLOPT_SSL_VERIFYPEER => false,
        ]);

        $response = curl_exec($ch);
        curl_close($ch);

        $data = json_decode($response, true);
        if (!empty($data['files'])) {
            return $data['files'][0]['id'];
        }
        return null;
    }

    /**
     * Delete a file from Google Drive
     */
    public function deleteFile($fileId) {
        $token = $this->getAccessToken();

        $ch = curl_init("https://www.googleapis.com/drive/v3/files/$fileId");
        curl_setopt_array($ch, [
            CURLOPT_CUSTOMREQUEST  => 'DELETE',
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER     => [
                "Authorization: Bearer $token",
            ],
            CURLOPT_SSL_VERIFYPEER => false,
        ]);

        curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        return $httpCode === 204 || $httpCode === 200;
    }

    /**
     * Get file info
     */
    public function getFile($fileId) {
        $token = $this->getAccessToken();

        $ch = curl_init("https://www.googleapis.com/drive/v3/files/$fileId?fields=id,name,mimeType,size,webViewLink,webContentLink,thumbnailLink");
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER     => [
                "Authorization: Bearer $token",
            ],
            CURLOPT_SSL_VERIFYPEER => false,
        ]);

        $response = curl_exec($ch);
        curl_close($ch);

        return json_decode($response, true);
    }

    private function base64url($data) {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }
}
