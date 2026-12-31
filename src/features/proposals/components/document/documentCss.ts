/**
 * 제안서 문서(P3d · P3b PDF) 모양 — 견본 `5_샘플_PDF/SHOWROOMZ_공구제안서_PDF샘플_v0_7.html`(성과보고서 v0.6 겉모양)
 * 값을 그대로 옮기고 `.pzd` 아래로 가뒀다. 화면 미리보기와 인쇄(PDF로 저장)가 같은 CSS를 쓴다.
 * Tailwind를 쓰지 않는 이유: 인쇄 창(새 창)에는 앱 CSS가 없어 이 문자열 하나로 그려야 한다.
 */
export const PROPOSAL_DOCUMENT_CSS = `
.pzd{color:#1A1B1F;word-break:keep-all;font-feature-settings:'tnum';-webkit-print-color-adjust:exact;print-color-adjust:exact;font-family:'Pretendard',-apple-system,BlinkMacSystemFont,'Malgun Gothic','맑은 고딕',sans-serif}
.pzd .sheet{width:595px;min-height:842px;box-sizing:border-box;padding:40px 46px 56px;background:#fff;position:relative;box-shadow:0 1px 3px rgba(0,0,0,.12)}
.pzd .doc{width:503px;font-size:12px;line-height:1.6}
.pzd tr,.pzd .pc,.pzd .ans,.pzd .hi,.pzd .exl,.pzd .pnote,.pzd .nt li{break-inside:avoid}
.pzd thead{display:table-header-group}
.pzd h2{break-after:avoid}
.pzd .exl,.pzd .pnote{break-before:avoid}
.pzd .hd,.pzd h1,.pzd .meta{break-after:avoid}
.pzd p{margin:0}
.pzd .ac{color:#3B5BDB}
.pzd .hd{display:flex;justify-content:space-between;align-items:center;padding-bottom:10px;border-bottom:1px solid #D5D9E2}
.pzd .hd .br{display:flex;align-items:center;gap:10px}
.pzd .hd i{width:34px;height:34px;border-radius:50%;background:#EEF1FC;border:1px solid #C9D1F0;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:9px;color:#6B6F78;overflow:hidden}
.pzd .hd i img{width:100%;height:100%;object-fit:cover}
.pzd .hd b{font-size:13px;font-weight:700;color:#1A1B1F}
.pzd .hd span{font-size:11px;font-weight:600;color:#5A5F6B;letter-spacing:.2px}
.pzd h1{font-size:19px;line-height:1.35;font-weight:800;letter-spacing:-.4px;margin:16px 0 10px;color:#1A1B1F}
.pzd .meta{width:100%;border-collapse:collapse;table-layout:fixed;border-top:2px solid #1A1B1F;border-bottom:1px solid #D5D9E2}
.pzd .meta th,.pzd .meta td{padding:5px 0;font-size:12px;text-align:left;vertical-align:top}
.pzd .meta tr+tr th,.pzd .meta tr+tr td{border-top:1px solid #EEF0F4}
.pzd .meta th{width:58px;font-weight:500;color:#7A7F8A;font-size:11px}
.pzd .meta td{font-weight:500}
.pzd .meta td b{font-weight:700;color:#1A1B1F}
.pzd .meta td b.ac{color:#3B5BDB}
.pzd .meta tr td:nth-child(2){width:260px}
.pzd .hi{margin-top:12px;background:#F5F6F9;border-left:3px solid #1A1B1F;padding:10px 14px;font-size:12px;line-height:1.65}
.pzd h2{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:800;letter-spacing:-.2px;margin:14px 0 4px;padding-bottom:4px;border-bottom:1.5px solid #1A1B1F;color:#1A1B1F}
.pzd h2 i{width:22px;height:17px;background:#1A1B1F;color:#fff;font-style:normal;font-size:10px;font-weight:700;letter-spacing:.2px;display:flex;align-items:center;justify-content:center}
.pzd .kv{width:100%;border-collapse:collapse;table-layout:fixed}
.pzd .kv th{width:122px;white-space:nowrap;color:#5A5F6B;font-size:11.5px;font-weight:600;text-align:left;padding:3.5px 12px 3.5px 0;border-bottom:1px solid #EEF0F4;vertical-align:middle}
.pzd .kv td{padding:3.5px 12px;font-size:12px;font-weight:500;border-bottom:1px solid #EEF0F4;vertical-align:middle;line-height:1.55}
.pzd .kv td b{font-weight:700}
.pzd .kv td b.ac{color:#3B5BDB}
.pzd .kv td .sub{font-size:11px;font-weight:400;color:#4A4E57;margin-left:8px}
.pzd .pt + .kv,.pzd .pnote + .kv,.pzd .exl + .kv{margin-top:12px}
.pzd .pt{width:100%;border-collapse:collapse;table-layout:fixed}
.pzd .pt th{color:#5A5F6B;font-size:11px;font-weight:600;text-align:right;padding:6px 10px;border-bottom:1px solid #C9CED9}
.pzd .pt td{padding:5px 10px;font-size:12px;text-align:right;border-bottom:1px solid #EEF0F4}
.pzd .pt th:first-child,.pzd .pt td:first-child{padding-left:0}
.pzd .pt .l{text-align:left}
.pzd .pt td.l b{font-weight:600}
.pzd .pt td.l .op{display:block;font-size:11px;font-weight:400;color:#4A4E57;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pzd .pt td.l .on{margin-left:6px;color:#4A4E57}
.pzd .pt td.l .on:first-child{margin-left:0}
.pzd .pt tr.opt td{border-bottom:0;padding-bottom:2px}
.pzd .pt td.g{position:relative;font-weight:700;color:#3B5BDB}
.pzd .pt td.g sup{position:absolute;right:2px;top:50%;margin-top:-9px;font-size:10px;line-height:1}
.pzd .pt td.s{color:#4A4E57;text-decoration:line-through;text-decoration-color:#9A9DA5}
.pzd .pnote{font-size:10.5px;color:#4A4E57;margin:3px 0}
.pzd .exl{display:flex;justify-content:space-between;align-items:center;background:#3B5BDB;color:#fff;padding:5px 12px;font-size:12px;margin-top:8px}
.pzd .exl b{font-size:12px;font-weight:700}
.pzd .sc{width:100%;border-collapse:collapse;table-layout:fixed}
.pzd .sc th{color:#5A5F6B;font-size:11.5px;font-weight:600;text-align:left;padding:5px 12px;border-bottom:1px solid #C9CED9}
.pzd .sc td{padding:3.5px 12px;font-size:12px;border-bottom:1px solid #EEF0F4}
.pzd .sc th:first-child,.pzd .sc td:first-child{padding-left:0}
.pzd .sc td:first-child{font-weight:600}
.pzd .sc td b{font-weight:700;color:#3B5BDB}
.pzd .sc td:last-child{color:#4A4E57;font-size:11.5px}
.pzd .nt{margin:12px 0 0;padding-left:16px;font-size:10.5px;line-height:1.7;color:#4A4E57}
.pzd .pc{display:flex;gap:14px;padding:8px 0;border-bottom:1px solid #E4E5E9;align-items:center}
.pzd .pc i{width:66px;height:66px;border-radius:8px;background:#F0F2F6;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:9px;color:#6B6F78;overflow:hidden}
.pzd .pc i img{width:100%;height:100%;object-fit:cover}
.pzd .pc b{display:block;font-size:12px;font-weight:700}
.pzd .pc ul{margin:3px 0 4px;padding-left:16px;font-size:11.5px;line-height:1.6;color:#2A2C31}
.pzd .ans{display:flex;gap:20px;align-items:center;border-bottom:1px solid #D5D9E2;padding:12px 0}
.pzd .qr{width:104px;height:104px;flex-shrink:0;border:1px dashed #9A9DA5;display:flex;align-items:center;justify-content:center;font-size:10px;color:#6B6F78;text-align:center;line-height:1.4}
.pzd .tx > b{display:block;font-size:12.5px;font-weight:700}
.pzd .tx .u{font-size:12px;font-weight:700;margin:3px 0 8px;color:#3B5BDB}
.pzd .tx p{font-size:12px}
.pzd .tx p.ct{font-size:11.5px;color:#4A4E57;margin-top:2px}
.pzd .ft{position:absolute;left:46px;right:46px;bottom:22px;display:flex;justify-content:space-between;font-size:9px;color:#6B6F78;border-top:1px solid #D6D8DD;padding-top:8px}
@media print{
  @page{size:A4;margin:40px 46px 56px}
  html,body{margin:0;padding:0;background:#fff}
  .pzd .sheet{width:auto;min-height:0;padding:0;box-shadow:none;position:static}
  .pzd .doc{width:auto}
  .pzd .ft{position:fixed;left:0;right:0;bottom:-36px}
}
`
