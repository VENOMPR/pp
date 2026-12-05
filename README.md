# Kraven — Panou Admin & Embeddable Modal Widget

Kraven oferă pe ruta `/` autentificarea administratorului și panoul Ant Design (`/admin`), iar interfața utilizatorului pentru solicitări nesensibile este încapsulată într-un **Embeddable Modal Widget** complet izolat prin Shadow DOM (`public/veriflow-widget.js` și `public/veriflow-widget.mjs`).

### Internal request codes

Run `npm run codes:issue` on the Kraven server to issue a record. Give the requester its 16-digit internal ID, four-digit batch code, issue year, issue month and Kraven confirmation code. After the first step, approve the request in the dashboard. The server checks the confirmation code and returns the final result immediately.

The server stores the issued record digests in `prisma/internal-codes/`. Keep this directory on persistent storage, or set `VERIFLOW_CODE_DIRECTORY` for both the server and the issuing command.

## 1. Integrare Embeddable Modal Widget

### Un script pe site-ul gazdă

Cu Kraven pornit prin `npm run dev`, adaugă fragmentul în `index.html` pe celălalt site. Un exemplu complet este în [examples/index.html](examples/index.html).

```html
<button type="button" data-veriflow-open>Verifică solicitarea</button>
<script defer src="http://localhost:3000/veriflow-widget.js"></script>
```

Butonul este opțional pentru autodeschidere. În **Constructor Widget**, activează **Autodeschidere automată** și apasă **Salvează configurația**. Paginile deschise primesc schimbările prin evenimente SSE. Dacă fluxul este indisponibil, widgetul verifică setările la fiecare cinci secunde.

Pentru publicare, găzduiește proiectul pe un server Node.js cu HTTPS și cu stocare persistentă pentru SQLite. Rulează `npm ci`, `npm run build` și `npm start` cu `NODE_ENV=production` la pornire. Înlocuiește `http://localhost:3000` din script cu originea HTTPS a serviciului. Site-ul gazdă încarcă scriptul direct de acolo. Dacă site-ul are o politică CSP, permite originea Kraven în `script-src` și `connect-src`.

API-ul public al widgetului acceptă implicit integrarea de pe alte origini. Poți limita accesul din browsere prin `WIDGET_ALLOWED_ORIGINS=https://magazin.example,https://www.magazin.example` în mediul serverului, urmat de repornire. Fiecare sesiune externă folosește un token individual, păstrat în memoria paginii.

### Deschidere din JavaScript
```html
<script src="/veriflow-widget.js"></script>
<script>
  const widget = VeriFlowWidget.init({
    apiBaseUrl: 'https://domeniu-kraven.tld',
    theme: 'auto', // 'light' | 'dark' | 'auto'
    maxWidth: '400px',
    borderRadius: '24px',
    blurIntensity: 8,
    brandName: 'Kraven',
    logoUrl: 'https://domeniu-kraven.tld/logo.png',
  });
  document.getElementById('open-btn').addEventListener('click', () => widget.open());
</script>
```

### React / Next.js (`'use client'`)
```tsx
import { useState } from 'react';
import { VeriFlowModalWidget } from './src/widget/VeriFlowModalWidget';

export function RequestTrigger() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Verifică solicitarea</button>
      <VeriFlowModalWidget
        open={open}
        onClose={() => setOpen(false)}
        theme="light"
        maxWidth="400px"
        borderRadius="24px"
        blurIntensity={8}
        brandName="Kraven"
      />
    </>
  );
}
```

### Vue / Web Component (`<veriflow-widget>`)
```html
<script src="/veriflow-widget.js"></script>
<veriflow-widget id="vf" theme="auto" brand-name="Kraven"></veriflow-widget>
<button @click="$refs.vf.open()">Verifică solicitarea</button>
```

## 2. Configurare suportată

- `colors`: personalizare completă pentru fundal, suprafețe, text, accent, eroare, succes și backdrop.
- `fontFamily` / `monoFontFamily`: fonturi dedicate UI și monospațiat.
- `borderRadius`: raza colțurilor modalului (implicit `'24px'`).
- `maxWidth`: lățime maximă (implicit `'400px'`, configurabil până la `'420px'`).
- `blurIntensity`: intensitatea blur-ului de fundal în pixeli (implicit `8`).
- `theme`: `'light' | 'dark' | 'auto'`.
- `texts`: traduceri și texte personalizabile pentru toate cele 3 etape.
- `brandName` / `logoUrl`: identitatea autorizată a serviciului.

> Widgetul validează formatul și lungimea câmpurilor conform regulilor configurate și izolează stilurile prin Shadow DOM fără a altera website-ul gazdă.

## 3. Rulare locală și teste

```bash
npm install
npm run dev
```

La instalare, npm generează clientul Prisma. Dacă apare `@prisma/client did not initialize yet`, rulează `npm run db:generate` din directorul proiectului și repornește serverul.

### Reconstruirea widgetului și rularea testelor

```bash
npm run build:widget
npx --yes tsx --test src/lib/luhn.test.ts src/lib/stateMachine.test.ts src/widget/core.test.ts server/security.test.ts tests/e2e.test.ts
```
