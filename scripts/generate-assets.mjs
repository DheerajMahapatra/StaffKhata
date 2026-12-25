import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const outDir = path.resolve('assets/images');
await mkdir(outDir, { recursive: true });

const rupeeFont = "Nirmala UI, Segoe UI, Arial, DejaVu Sans, sans-serif";

const logoSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <radialGradient id="bg" cx="48%" cy="42%" r="70%">
      <stop offset="0" stop-color="#1A5A5C"/>
      <stop offset="0.62" stop-color="#0F3D3E"/>
      <stop offset="1" stop-color="#0A2E2E"/>
    </radialGradient>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="22" stdDeviation="20" flood-color="#051C1C" flood-opacity="0.38"/>
    </filter>
    <filter id="badgeShadow" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="12" stdDeviation="12" flood-color="#041817" flood-opacity="0.42"/>
    </filter>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <circle cx="512" cy="512" r="410" fill="none" stroke="#5FD3B8" stroke-opacity="0.10" stroke-width="2"/>
  <circle cx="512" cy="512" r="330" fill="none" stroke="#FBBF24" stroke-opacity="0.08" stroke-width="2"/>

  <g transform="rotate(-7 512 512)" filter="url(#soft)">
    <!-- page block -->
    <rect x="286" y="270" width="448" height="508" rx="48" fill="#FFF7E6"/>
    <rect x="298" y="262" width="448" height="508" rx="48" fill="#FDE9BF"/>
    <!-- back cover -->
    <rect x="248" y="246" width="462" height="522" rx="52" fill="#B45309"/>
    <!-- front cover -->
    <rect x="260" y="234" width="462" height="522" rx="52" fill="#F59E0B"/>
    <rect x="280" y="254" width="422" height="482" rx="40" fill="#FBBF24" fill-opacity="0.34"/>
    <!-- spine -->
    <rect x="292" y="250" width="58" height="490" rx="28" fill="#D97706"/>
    <rect x="304" y="250" width="10" height="490" fill="#B45309" fill-opacity="0.55"/>
    <!-- binding rings -->
    <g fill="#0F3D3E">
      <rect x="292" y="322" width="58" height="16" rx="8"/>
      <rect x="292" y="424" width="58" height="16" rx="8"/>
      <rect x="292" y="526" width="58" height="16" rx="8"/>
      <rect x="292" y="628" width="58" height="16" rx="8"/>
    </g>
    <!-- cover frame -->
    <rect x="382" y="286" width="280" height="388" rx="26" fill="none" stroke="#FFF7E6" stroke-opacity="0.65" stroke-width="6"/>
    <text x="522" y="548" text-anchor="middle" font-family="${rupeeFont}" font-size="270" font-weight="800" fill="#FFFDF7">₹</text>
    <rect x="444" y="612" width="156" height="14" rx="7" fill="#FFF7E6" fill-opacity="0.9"/>
    <rect x="474" y="640" width="96" height="10" rx="5" fill="#FFF7E6" fill-opacity="0.55"/>
  </g>

  <!-- scalloped amber check badge -->
  <g transform="translate(748 742)" filter="url(#badgeShadow)">
    <path d="${Array.from({ length: 24 }, (_, i) => {
      const a = (Math.PI * 2 * i) / 24 - Math.PI / 2;
      const r = i % 2 === 0 ? 128 : 108;
      return `${i === 0 ? 'M' : 'L'}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
    }).join(' ')} Z" fill="#FBBF24"/>
    <circle r="82" fill="#D97706"/>
    <circle r="74" fill="#F59E0B"/>
    <path d="M -34 2 L -8 28 L 40 -24" fill="none" stroke="#FFFDF7" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;

const emptySvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFF9EE"/>
      <stop offset="1" stop-color="#EAF6F1"/>
    </linearGradient>
    <filter id="sh" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="26" stdDeviation="24" flood-color="#0F3D3E" flood-opacity="0.2"/>
    </filter>
  </defs>
  <rect width="1024" height="1024" fill="url(#sky)"/>
  <circle cx="182" cy="194" r="118" fill="#FDE8B8" fill-opacity="0.75"/>
  <circle cx="858" cy="832" r="150" fill="#CFEFE5" fill-opacity="0.8"/>
  <circle cx="148" cy="842" r="58" fill="#FBD9B5" fill-opacity="0.7"/>
  <g fill="#E7D6BC">
    <circle cx="236" cy="326" r="9"/><circle cx="812" cy="256" r="11"/><circle cx="892" cy="690" r="8"/>
    <circle cx="150" cy="616" r="7"/><circle cx="760" cy="150" r="6"/>
  </g>

  <!-- floating mint checkmark circles -->
  <g filter="url(#sh)">
    <circle cx="792" cy="596" r="128" fill="#A7F3D0"/>
    <path d="M 738 596 l 34 36 l 74 -82" fill="none" stroke="#FFFFFF" stroke-width="28" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="858" cy="402" r="88" fill="#6EE7B7"/>
    <path d="M 820 402 l 24 26 l 54 -60" fill="none" stroke="#FFFFFF" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>
  </g>

  <!-- clipboard -->
  <g filter="url(#sh)">
    <rect x="306" y="190" width="400" height="684" rx="56" fill="#0F3D3E"/>
    <rect x="326" y="212" width="360" height="642" rx="42" fill="#1A5A5C"/>
    <rect x="358" y="276" width="296" height="548" rx="26" fill="#FFFFFF"/>
    <rect x="354" y="270" width="304" height="92" rx="28" fill="#0A2E2E"/>
    <rect x="426" y="148" width="176" height="112" rx="38" fill="#2B7A78"/>
    <rect x="470" y="176" width="88" height="26" rx="13" fill="#0F3D3E"/>
    <circle cx="514" cy="230" r="12" fill="#DDF0E9"/>
    <!-- lines -->
    <g stroke-linecap="round">
      <circle cx="412" cy="420" r="15" fill="#DDF0E9" stroke="#2B7A78" stroke-width="8"/>
      <rect x="448" y="409" width="156" height="20" rx="10" fill="#DDF0E9"/>
      <circle cx="412" cy="512" r="15" fill="#DDF0E9" stroke="#2B7A78" stroke-width="8"/>
      <rect x="448" y="501" width="130" height="20" rx="10" fill="#DDF0E9"/>
      <circle cx="412" cy="604" r="15" fill="#FEF3C7" stroke="#F59E0B" stroke-width="8"/>
      <rect x="448" y="593" width="166" height="20" rx="10" fill="#FEF3C7"/>
      <circle cx="412" cy="696" r="15" fill="#DDF0E9" stroke="#2B7A78" stroke-width="8"/>
      <rect x="448" y="685" width="112" height="20" rx="10" fill="#DDF0E9"/>
    </g>
    <rect x="404" y="752" width="204" height="16" rx="8" fill="#F2ECE1"/>
  </g>

  <!-- golden pencil -->
  <g transform="rotate(9 214 520)" filter="url(#sh)">
    <rect x="176" y="214" width="78" height="566" rx="20" fill="#F59E0B"/>
    <rect x="176" y="214" width="26" height="566" rx="13" fill="#FBBF24"/>
    <rect x="176" y="172" width="78" height="74" rx="22" fill="#FDE68A"/>
    <rect x="176" y="160" width="78" height="44" rx="20" fill="#2B7A78"/>
    <path d="M 176 778 H 254 L 215 888 Z" fill="#F5D0A9"/>
    <path d="M 199 830 H 231 L 215 888 Z" fill="#0F3D3E"/>
  </g>
</svg>`;

const heroSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">
  <defs>
    <linearGradient id="heroSky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFF7E8"/>
      <stop offset="0.58" stop-color="#EFF8F1"/>
      <stop offset="1" stop-color="#CDEBE2"/>
    </linearGradient>
    <linearGradient id="heroGround" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#BFE6D9"/>
      <stop offset="1" stop-color="#8FD0BE"/>
    </linearGradient>
    <filter id="heroShadow" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="20" stdDeviation="18" flood-color="#0F3D3E" flood-opacity="0.18"/>
    </filter>
    <g id="coin">
      <circle r="46" fill="#D97706"/>
      <circle r="38" fill="#FBBF24"/>
      <circle r="30" fill="none" stroke="#FEF3C7" stroke-width="4"/>
      <text y="17" text-anchor="middle" font-family="${rupeeFont}" font-weight="800" font-size="46" fill="#78350F">₹</text>
    </g>
  </defs>
  <rect width="1600" height="900" fill="url(#heroSky)"/>
  <circle cx="1330" cy="160" r="108" fill="#FDE9B8" fill-opacity="0.85"/>
  <circle cx="238" cy="130" r="62" fill="#FFFFFF" fill-opacity="0.62"/>
  <circle cx="300" cy="146" r="82" fill="#FFFFFF" fill-opacity="0.55"/>
  <circle cx="1390" cy="300" r="46" fill="#FFFFFF" fill-opacity="0.6"/>
  <path d="M0 690 Q 280 600 560 690 T 1120 690 T 1600 660 V 900 H 0 Z" fill="url(#heroGround)"/>
  <path d="M0 780 Q 340 710 720 780 T 1600 760 V 900 H 0 Z" fill="#7AC7B4" fill-opacity="0.55"/>

  <!-- dark teal attendance dashboard -->
  <g filter="url(#heroShadow)">
    <rect x="104" y="190" width="520" height="520" rx="46" fill="#0F3D3E"/>
    <rect x="130" y="216" width="468" height="468" rx="34" fill="#142F30"/>
    <rect x="158" y="246" width="196" height="30" rx="15" fill="#DDF0E9"/>
    <rect x="446" y="246" width="124" height="30" rx="15" fill="#FBBF24"/>
    <g>
      ${[0, 1, 2, 3].map((i) => {
        const x = 158 + (i % 2) * 228;
        const y = 314 + Math.floor(i / 2) * 168;
        const skins = ['#B97850', '#E0A77E', '#8D5524', '#D99A6C'];
        const shirts = ['#F59E0B', '#2B7A78', '#FBBF24', '#5FD3B8'];
        return `
          <rect x="${x}" y="${y}" width="196" height="140" rx="26" fill="#1B403F"/>
          <circle cx="${x + 58}" cy="${y + 68}" r="36" fill="${skins[i]}"/>
          <path d="M ${x + 26} ${y + 62} Q ${x + 58} ${y + 20} ${x + 90} ${y + 62} L ${x + 86} ${y + 46} Q ${x + 58} ${y + 26} ${x + 30} ${y + 46} Z" fill="#162423"/>
          <rect x="${x + 104}" y="${y + 46}" width="72" height="16" rx="8" fill="#DDF0E9" fill-opacity="0.9"/>
          <rect x="${x + 104}" y="${y + 74}" width="48" height="12" rx="6" fill="#DDF0E9" fill-opacity="0.45"/>
          <circle cx="${x + 142}" cy="${y + 106}" r="22" fill="${shirts[i]}"/>
          <path d="M ${x + 131} ${y + 106} l 8 8 l 15 -17" fill="none" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        `;
      }).join('')}
    </g>
  </g>

  <!-- floating rupee coins -->
  <g filter="url(#heroShadow)">
    <use href="#coin" transform="translate(716 260) scale(1.1)"/>
    <use href="#coin" transform="translate(792 410) scale(0.86)"/>
    <use href="#coin" transform="translate(690 520) scale(0.72)"/>
    <use href="#coin" transform="translate(870 232) scale(0.62)"/>
    <path d="M 760 590 C 780 548 790 522 786 478" fill="none" stroke="#0F766E" stroke-width="12" stroke-linecap="round"/>
    <path d="M 760 590 C 740 548 732 514 742 466" fill="none" stroke="#0F766E" stroke-width="12" stroke-linecap="round" stroke-opacity="0.55"/>
    <path d="M 772 470 L 786 446 L 802 470" fill="none" stroke="#0F766E" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
  </g>

  <!-- bank building -->
  <g filter="url(#heroShadow)">
    <rect x="1022" y="536" width="442" height="42" rx="12" fill="#E9D7B9"/>
    <rect x="1044" y="570" width="398" height="26" rx="10" fill="#D9C19A"/>
    <g fill="#F7EAD2">
      <rect x="1068" y="410" width="50" height="136" rx="14"/>
      <rect x="1168" y="410" width="50" height="136" rx="14"/>
      <rect x="1268" y="410" width="50" height="136" rx="14"/>
      <rect x="1368" y="410" width="50" height="136" rx="14"/>
    </g>
    <rect x="1060" y="392" width="366" height="34" rx="12" fill="#FBF1DE"/>
    <path d="M 1038 392 L 1243 286 L 1448 392 Z" fill="#2B7A78"/>
    <path d="M 1098 370 L 1243 302 L 1388 370 Z" fill="#3C938F"/>
    <text x="1243" y="370" text-anchor="middle" font-family="${rupeeFont}" font-weight="800" font-size="52" fill="#FFF7E6">₹</text>
    <rect x="1190" y="448" width="106" height="88" rx="40" fill="#0F3D3E"/>
    <rect x="1232" y="474" width="22" height="62" rx="11" fill="#FBBF24"/>
    <rect x="1098" y="570" width="290" height="20" rx="8" fill="#E7D2AF"/>
  </g>

  <!-- trees -->
  <g>
    <rect x="952" y="610" width="22" height="120" rx="11" fill="#8A5A32"/>
    <circle cx="963" cy="572" r="74" fill="#2B7A78"/>
    <circle cx="922" cy="606" r="46" fill="#3C938F"/>
    <circle cx="1006" cy="602" r="50" fill="#1A5A5C"/>
    <rect x="1488" y="640" width="18" height="96" rx="9" fill="#8A5A32"/>
    <circle cx="1497" cy="608" r="58" fill="#2B7A78"/>
    <circle cx="1462" cy="638" r="38" fill="#3C938F"/>
  </g>

  <!-- analytics tablet -->
  <g transform="rotate(-5 138 750)" filter="url(#heroShadow)">
    <rect x="42" y="694" width="212" height="144" rx="26" fill="#0F3D3E"/>
    <rect x="58" y="710" width="180" height="112" rx="16" fill="#FBF8F3"/>
    <rect x="82" y="778" width="22" height="28" rx="6" fill="#F59E0B"/>
    <rect x="114" y="758" width="22" height="48" rx="6" fill="#2B7A78"/>
    <rect x="146" y="738" width="22" height="68" rx="6" fill="#0F3D3E"/>
    <rect x="178" y="726" width="22" height="80" rx="6" fill="#FBBF24"/>
  </g>
</svg>`;

async function render(name, svg, width, height, format = 'jpeg') {
  const file = path.join(outDir, `${name}.jpg`);
  const pipeline = sharp(Buffer.from(svg)).resize(width, height);
  if (format === 'jpeg') await pipeline.jpeg({ quality: 93, chromaSubsampling: '4:4:4' }).toFile(file);
  else await pipeline.png().toFile(file);
  console.log('wrote', file);
}

await render('img_launcher_foreground_1797923745537', logoSvg, 1024, 1024);
await render('img_empty_staff_1797923745875', emptySvg, 1024, 1024);
await render('img_auth_hero_1797923745757', heroSvg, 1600, 900);
// Also provide a PNG copy for launcher tooling that insists on PNG.
await sharp(path.join(outDir, 'img_launcher_foreground_1797923745537.jpg'))
  .png()
  .toFile(path.join(outDir, 'icon.png'));
console.log('wrote icon.png');
