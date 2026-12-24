<?php
/**
 * AI Analysis API
 * POST /api/ai/analyze.php - Analyze content performance with AI
 */
require_once __DIR__ . '/../config.php';

$method = $_SERVER['REQUEST_METHOD'];

if ($method !== 'POST') {
    jsonError('Method not allowed', 405);
}

$user = requireAuth();
$input = getJsonInput();
$contentId = $input['content_id'] ?? null;

if (!$contentId) {
    jsonError('กรุณาระบุ content_id');
}
requireContentAccess($user, $contentId);

$db = getDB();

// Get content with all test results
$sql = "SELECT c.*, 
        p.name as plant_name, pr.name as product_name,
        GROUP_CONCAT(
            CONCAT('{',
                '\"page\":\"', pg.name, '\",',
                '\"ad_spend\":', COALESCE(tr.ad_spend, 0), ',',
                '\"impressions\":', COALESCE(tr.impressions, 0), ',',
                '\"leads\":', COALESCE(tr.leads, 0), ',',
                '\"orders\":', COALESCE(tr.orders, 0), ',',
                '\"revenue\":', COALESCE(tr.revenue, 0),
            '}')
        ) as test_data
        FROM contents c
        LEFT JOIN plants p ON c.plant_id = p.id
        LEFT JOIN products pr ON c.product_id = pr.id
        LEFT JOIN tests t ON t.content_id = c.id
        LEFT JOIN test_results tr ON tr.test_id = t.id
        LEFT JOIN pages pg ON t.page_id = pg.id
        WHERE c.id = ?
        GROUP BY c.id";

$stmt = $db->prepare($sql);
$stmt->execute([$contentId]);
$content = $stmt->fetch();

if (!$content) {
    jsonError('ไม่พบคอนเทนต์', 404);
}

if (empty($content['test_data'])) {
    jsonError('ยังไม่มีข้อมูลผลทดสอบ');
}

// Build AI prompt
$prompt = "คุณเป็นผู้เชี่ยวชาญด้านการตลาดดิจิทัล กรุณาวิเคราะห์ผลประกอบการของคอนเทนต์ต่อไปนี้:

ข้อมูลคอนเทนต์:
- ชื่อ: {$content['auto_name']}
- ประเภทงาน: {$content['work_type']}
- ประเภทคอนเทนต์: {$content['content_type']}
- พืชหลัก: {$content['plant_name']}
- สินค้า: {$content['product_name']}

ผลการทดสอบ: [{$content['test_data']}]

กรุณา:
1. ให้คะแนน 1-5 (1=แย่, 2=พอใช้, 3=ปานกลาง, 4=ดี, 5=ดีมาก) โดยพิจารณาจากความคุ้มค่า เทียบต้นทุนกับยอดขาย ต้นทุนต่อการทัก
2. สรุปผลวิเคราะห์ภาษาไทยแบบสั้น กระชับ (ไม่เกิน 3 บรรทัด) อธิบายเหตุผลของคะแนน พร้อมคำแนะนำ

ตอบเป็น JSON format: {\"score\": <1-5>, \"insight\": \"<คำอธิบาย>\"}";

// Check if API key is configured
if (empty(OPENAI_API_KEY)) {
    // Mock response for development
    $totalSpend = 0;
    $totalRevenue = 0;
    $totalLeads = 0;
    
    // Parse test data for mock scoring
    $tests = json_decode('[' . $content['test_data'] . ']', true) ?: [];
    foreach ($tests as $t) {
        $totalSpend += $t['ad_spend'] ?? 0;
        $totalRevenue += $t['revenue'] ?? 0;
        $totalLeads += $t['leads'] ?? 0;
    }
    
    $roas = $totalSpend > 0 ? $totalRevenue / $totalSpend : 0;
    $costPerLead = $totalLeads > 0 ? $totalSpend / $totalLeads : 999;
    
    if ($roas >= 3) $score = 5;
    elseif ($roas >= 2) $score = 4;
    elseif ($roas >= 1) $score = 3;
    elseif ($roas >= 0.5) $score = 2;
    else $score = 1;

    $scoreLabels = [1 => 'แย่', 2 => 'พอใช้', 3 => 'ปานกลาง', 4 => 'ดี', 5 => 'ดีมาก'];
    $insight = "ได้คะแนน {$score} ({$scoreLabels[$score]}) - ROAS: " . number_format($roas, 2) . 
               "x | ต้นทุนต่อ Lead: ฿" . number_format($costPerLead, 0) . 
               " | ยอดขายรวม: ฿" . number_format($totalRevenue, 0);

    $aiResult = ['score' => $score, 'insight' => $insight];
} else {
    // Call OpenAI API
    $ch = curl_init('https://api.openai.com/v1/chat/completions');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_HTTPHEADER => [
            'Content-Type: application/json',
            'Authorization: Bearer ' . OPENAI_API_KEY,
        ],
        CURLOPT_POSTFIELDS => json_encode([
            'model' => OPENAI_MODEL,
            'messages' => [
                ['role' => 'system', 'content' => 'คุณเป็น AI ผู้เชี่ยวชาญด้านการตลาดดิจิทัล ตอบเป็น JSON เท่านั้น'],
                ['role' => 'user', 'content' => $prompt],
            ],
            'temperature' => 0.3,
            'max_tokens' => 500,
        ]),
    ]);

    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($httpCode !== 200) {
        jsonError('AI วิเคราะห์ไม่สำเร็จ กรุณาลองอีกครั้ง', 500);
    }

    $data = json_decode($response, true);
    $aiText = $data['choices'][0]['message']['content'] ?? '';
    
    // Parse JSON from AI response
    preg_match('/\{.*\}/s', $aiText, $matches);
    $aiResult = json_decode($matches[0] ?? '{}', true);
    
    if (!isset($aiResult['score']) || !isset($aiResult['insight'])) {
        jsonError('AI ส่งข้อมูลไม่สมบูรณ์', 500);
    }
}

// Save to database
$stmt = $db->prepare("UPDATE contents SET ai_score = ?, ai_insight = ? WHERE id = ?");
$stmt->execute([$aiResult['score'], $aiResult['insight'], $contentId]);

jsonSuccess($aiResult, 'วิเคราะห์สำเร็จ');
