/**
 * 제안서 문서 모양 — 시안 05 A15 `.dv` 값을 그대로 옮기고 `.pzd` 아래로 가뒀다. PDF는 서버가 만든다.
 */
export const PROPOSAL_DOCUMENT_CSS = `
.pzd{width:560px;margin:0 auto;font-size:12px;line-height:1.6;color:#1A1B1F;word-break:keep-all;font-feature-settings:'tnum'}
.pzd tr,.pzd .nt li{break-inside:avoid}
.pzd thead{display:table-header-group}
.pzd h2{break-after:avoid}
.pzd .hd,.pzd h1,.pzd .meta{break-after:avoid}
.pzd p{margin:0}
.pzd .ac{color:#2E48B0}
.pzd .hd{display:flex;justify-content:space-between;align-items:center;padding-bottom:12px;border-bottom:2px solid #3B5BDB}
.pzd .hd .br{display:flex;align-items:center;gap:10px}
.pzd .hd i{width:34px;height:34px;border-radius:50%;background:#EEF1FC;border:1px solid #C9D1F0;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:9px;color:#6B6F78}
.pzd .hd b{font-size:13px;font-weight:700}
.pzd .hd span{font-size:11.5px;font-weight:600;color:#2E48B0;letter-spacing:.2px}
.pzd h1{font-size:18px;line-height:1.35;font-weight:700;letter-spacing:-.3px;margin:16px 0 10px}
.pzd .meta{width:100%;border-collapse:collapse;table-layout:fixed}
.pzd .meta th,.pzd .meta td{padding:5px 0;font-size:12px;text-align:left;vertical-align:top}
.pzd .meta th{width:58px;font-weight:500;color:#4A4E57}
.pzd .meta td{font-weight:500}
.pzd .meta td b{font-weight:700}
.pzd .hi{margin-top:10px;background:#EEF1FC;border-radius:6px;padding:10px 14px;font-size:12px;line-height:1.65;white-space:pre-line}
.pzd .meta tr td:nth-child(2){width:260px}
.pzd h2{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;letter-spacing:-.2px;margin:12px 0 7px}
.pzd h2.first{margin-top:0}
.pzd h2 i{width:18px;height:18px;border-radius:4px;background:#3B5BDB;color:#fff;font-style:normal;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center}
.pzd .kv{width:100%;border-collapse:collapse;table-layout:fixed;border-top:1.5px solid #3B5BDB}
.pzd .kv th{width:122px;white-space:nowrap;background:#EEF1FC;color:#2E48B0;font-size:11.5px;font-weight:600;text-align:left;padding:4.5px 12px;border-bottom:1px solid #DCE2F8;vertical-align:middle}
.pzd .kv td{padding:4.5px 12px;font-size:12px;font-weight:500;border-bottom:1px solid #E4E5E9;vertical-align:middle;line-height:1.55}
.pzd .kv td b{font-weight:700}
.pzd .kv td b.ac{color:#2E48B0}
.pzd .kv td .sub{font-size:11px;font-weight:400;color:#4A4E57;margin-left:8px}
.pzd .pt + .kv{margin-top:8px}
.pzd .bigo{border-top:1.5px solid #3B5BDB;border-bottom:1px solid #E4E5E9;padding:7px 12px;font-size:12px;font-weight:500;line-height:1.6;white-space:pre-line;break-inside:avoid}
.pzd .pt{width:100%;border-collapse:collapse;table-layout:fixed;border-top:1.5px solid #3B5BDB}
.pzd .pt th{background:#EEF1FC;color:#2E48B0;font-size:11px;font-weight:600;text-align:right;padding:6px 10px;border-bottom:1px solid #DCE2F8}
.pzd .pt td{padding:5px 10px;font-size:12px;text-align:right;border-bottom:1px solid #E4E5E9}
.pzd .pt .l{text-align:left}
.pzd .pt td.l b{font-weight:600}
.pzd .pt td.l .op{display:block;font-size:11px;font-weight:400;color:#4A4E57;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pzd .pt td.g{position:relative}
.pzd .pt td.s{color:#4A4E57;text-decoration:line-through;text-decoration-color:#9A9DA5}
.pzd .pt td.g{font-weight:700;color:#2E48B0}
.pzd .nt{margin:12px 0 0;padding-left:16px;font-size:10.5px;line-height:1.7;color:#4A4E57}
.pzd .pm col.im{width:66px}
.pzd .pm tbody{break-inside:avoid}
.pzd .pm .im{padding:9px 0;text-align:left;vertical-align:top}
.pzd .pm .im i{width:54px;height:54px;border-radius:8px;background:#F0F2F6;display:flex;align-items:center;justify-content:center;text-align:center;font-style:normal;font-size:9px;line-height:1.3;color:#6B6F78}
.pzd .pm th.l,.pzd .pm td.l{padding-left:0}
.pzd .pm tbody tr.a td{border-bottom:none;padding-top:9px;padding-bottom:0}
.pzd .pm tbody tr.a td.im{border-bottom:1px solid #E4E5E9;padding-bottom:9px}
.pzd .pm tr.o td{border:0;padding-top:2px;padding-bottom:2px;font-size:11.5px}
.pzd .pm tr.o.z td{border-bottom:1px solid #E4E5E9;padding-bottom:9px}
.pzd .pm tr.o td.l{color:#4A4E57}
.pzd .pm .on{font-size:11px;font-weight:400;color:#4A4E57;margin-left:4px}
.pzd .pm tr.b td{padding-top:2px;padding-bottom:9px;text-align:left}
.pzd .pm tr.b .op{display:block;font-size:11px;color:#4A4E57}
.pzd .pm tbody tr.one td{border-bottom:1px solid #E4E5E9;padding-bottom:9px}
.pzd .pm tr.b p.ds{margin:3px 0 0;white-space:pre-line;font-size:11.5px;line-height:1.6;color:#2A2C31}
.pzd .hd i img,.pzd .pm .im i img{width:100%;height:100%;object-fit:cover}
.pzd .hd i,.pzd .pm .im i{overflow:hidden}
`
