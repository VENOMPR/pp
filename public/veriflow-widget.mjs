function Pe(t,e=new Date){let o=t.trim(),c=/^(\d{2})\/(\d{2})$/.exec(o);if(!c)return{valid:!1,error:"Enter a date in MM/YY format, for example 12/28."};let g=Number(c[1]),m=2e3+Number(c[2]);if(g<1||g>12)return{valid:!1,error:"Enter a month between 01 and 12."};let v=e.getFullYear(),l=e.getMonth()+1;return m<v||m===v&&g<l?{valid:!1,error:"Choose the current month or a future month."}:m>v+20?{valid:!1,error:"Choose a year within the next 20 years."}:{valid:!0,month:g,year:m}}var ze=128*1024,ft=["spinner","clipboardCheck","shieldCheck","none","upload"];function gt(t){if(typeof t!="string"||t.length>Math.ceil(ze/3)*4+30)return!1;let e=/^data:image\/(png|svg\+xml);base64,([A-Za-z0-9+/]+={0,2})$/.exec(t);if(!e)return!1;let o=e[2],c=o.endsWith("==")?2:o.endsWith("=")?1:0;return o.length%4===0&&o.length/4*3-c<=ze}function Ee(t){let e=Number.isFinite(t.yearStart)?Math.max(1e3,Math.min(9999,Math.floor(t.yearStart))):2026,o=Number.isFinite(t.yearsAhead)?Math.max(0,Math.min(9999-e,Math.floor(t.yearsAhead))):Math.min(10,9999-e);return{yearStart:e,yearsAhead:o}}function ke(t){let{yearStart:e,yearsAhead:o}=Ee(t);return Array.from({length:o+1},(c,g)=>{let u=String(e+g);return{value:u,label:u}})}var Ue=ke({}),de=["January","February","March","April","May","June","July","August","September","October","November","December"].map((t,e)=>({value:String(e+1).padStart(2,"0"),label:t})),le={title:"Internal request",description:"Give your request a name.",buttonText:"Continue",waitingTitle:"Review in progress",waitingDescription:"Your request is being reviewed. This page will update automatically.",fields:[{id:"request_name",label:"Request name",placeholder:"Office supplies",required:!0,rule:"text",minLength:1,maxLength:64}]},te={title:"Confirm your request",description:"Enter the internal confirmation reference for this request.",buttonText:"Submit confirmation",waitingTitle:"Awaiting confirmation",waitingDescription:"Your confirmation is being reviewed. This page will update automatically.",fields:[{id:"internal_confirmation",label:"Kraven confirmation code",placeholder:"VF-\u2026",required:!0,rule:"regex",pattern:"^VF-[A-F0-9]{16}$",minLength:19,maxLength:19,exactLength:19,uppercase:!0,errorMessage:""}]},O={brandName:"Kraven",autoOpen:!1,autoOpenDelayMs:0,hideClose:!1,steps:[le,te],step1:le,step2:te,step3:{title:"Success",description:"Your request has been reviewed and approved.",buttonText:"Done",restartButtonText:"Start another request"}};function pt(t){return t===1?structuredClone(le):t===2?structuredClone(te):{title:`Review step ${t}`,description:"Enter the non-sensitive information for this step.",buttonText:"Continue",waitingTitle:`Reviewing step ${t}`,waitingDescription:"Your details have been submitted for review.",fields:[{id:`camp_p${t}_1`,label:`Step ${t} details`,placeholder:"Enter a value",required:!0,rule:"any",minLength:2,maxLength:32,exactLength:null,uppercase:!1,errorMessage:""}]}}function Ye(t){if(!t||t.length>80||/(\+|\*|\{)\s*\)(\+|\*|\{)/.test(t))return!1;try{return new RegExp(t),!0}catch{return!1}}function mt(t,e){return t.trim().toLowerCase().replace(/[^a-z0-9_-]+/g,"_").replace(/^_+|_+$/g,"").slice(0,32)||`field_${e+1}`}function ht(t,e){if(!Array.isArray(t)||t.length===0)return e.map(g=>({...g}));let o=new Set,c=[];for(let g=0;g<Math.min(t.length,4);g++){let u=t[g];if(!u||typeof u!="object")continue;let m=mt(typeof u.id=="string"?u.id:`camp_${g+1}`,g);for(;o.has(m);)m=`${m.slice(0,28)}_${g+1}`;o.add(m);let l=["any","text","digits","alphanumeric","email","date_mmyy","month_year","regex"].includes(u.rule)?u.rule:"any",C=Math.max(0,Math.min(64,Math.floor(Number(u.minLength??1)||0))),F=Math.floor(Number(u.maxLength??32)||32),z=Math.max(Math.max(1,C),Math.min(64,F)),L=u.exactLength!==null&&u.exactLength!==void 0&&Number(u.exactLength)>0?Math.max(1,Math.min(64,Math.floor(Number(u.exactLength)))):null,D=l==="regex"&&typeof u.pattern=="string"&&Ye(u.pattern.trim())?u.pattern.trim():void 0;c.push({id:m,label:(typeof u.label=="string"?u.label.trim():"").slice(0,60)||`Field ${g+1}`,placeholder:(typeof u.placeholder=="string"?u.placeholder.trim():"").slice(0,80),required:u.required!==!1,rule:l==="regex"&&!D?"any":l,minLength:l==="month_year"?7:L||C,maxLength:l==="month_year"?7:L||z,exactLength:l==="month_year"?7:L,...l==="month_year"?Ee(u):{},uppercase:!!u.uppercase,pattern:D,errorMessage:typeof u.errorMessage=="string"?u.errorMessage.trim().slice(0,140):""})}return c.length>0?c:e.map(g=>({...g}))}function Se(t,e){let o=t&&typeof t=="object"?t:{},c=gt(o.waitingIconImage)?o.waitingIconImage:void 0;return{title:(typeof o.title=="string"?o.title.trim():"").slice(0,80)||e.title,description:(typeof o.description=="string"?o.description.trim():"").slice(0,180)||e.description,buttonText:(typeof o.buttonText=="string"?o.buttonText.trim():"").slice(0,40)||e.buttonText,waitingTitle:(typeof o.waitingTitle=="string"?o.waitingTitle.trim():"").slice(0,80)||e.waitingTitle,waitingDescription:(typeof o.waitingDescription=="string"?o.waitingDescription.trim():"").slice(0,180)||e.waitingDescription,waitingIcon:o.waitingIcon&&ft.includes(o.waitingIcon)&&(o.waitingIcon!=="upload"||c)?o.waitingIcon:"spinner",waitingIconImage:c,waitingCancelText:typeof o.waitingCancelText=="string"?o.waitingCancelText.trim().slice(0,40):"",fields:ht(o.fields,e.fields)}}function Ie(t){if(!t||typeof t!="object")return structuredClone(O);let e=t,o=e.step3??{},c;Array.isArray(e.steps)&&e.steps.length>0?c=e.steps.slice(0,5).map((v,l)=>Se(v,pt(l+1))):c=[Se(e.step1,le),Se(e.step2,te)];let g=Number(e.autoOpenDelayMs??0),u=Number.isFinite(g)?Math.max(0,Math.min(1e4,Math.floor(g))):0,m=(typeof e.brandName=="string"?e.brandName.trim():"").slice(0,40);return{brandName:!m||m==="VeriFlow"?O.brandName:m,autoOpen:!!e.autoOpen,autoOpenDelayMs:u,hideClose:!!e.hideClose,steps:c,step1:c[0],step2:c[1]??structuredClone(te),step3:{title:(typeof o.title=="string"?o.title.trim():"").slice(0,80)||O.step3.title,description:(typeof o.description=="string"?o.description.trim():"").slice(0,180)||O.step3.description,buttonText:(typeof o.buttonText=="string"?o.buttonText.trim():"").slice(0,40)||O.step3.buttonText,restartButtonText:(typeof o.restartButtonText=="string"?o.restartButtonText.trim():"").slice(0,50)||O.step3.restartButtonText},updatedAt:typeof e.updatedAt=="string"?e.updatedAt:void 0}}function ne(t,e){if(Array.isArray(t.steps)&&t.steps.length>0){let o=Math.max(0,Math.min(t.steps.length-1,e-1));return t.steps[o]}return e<=1?t.step1:t.step2}function K(t){return t.steps.some(e=>e.fields.some(o=>o.id==="internal_id"||o.id==="request_name"))}function Me(t){return typeof t=="string"&&t.length<=64&&/^\p{L}[\p{L}\p{M} -]*$/u.test(t)}function ce(t,e){let o=(e??"").trim();if(t.uppercase&&(o=o.toUpperCase()),!o)return t.required?{valid:!1,normalized:"",error:t.errorMessage||`${t.label} is required.`}:{valid:!0,normalized:""};if(t.rule==="month_year"){let[c,g,u]=o.split("/"),{yearStart:m,yearsAhead:v}=Ee(t),l=m+v;return u===void 0&&de.some(F=>F.value===c)&&/^\d{4}$/.test(g??"")&&Number(g)>=m&&Number(g)<=l?{valid:!0,normalized:o}:{valid:!1,normalized:o,error:t.errorMessage||`Select a month and a year from ${m} to ${l}.`}}if(t.id==="request_name"&&!Me(o))return{valid:!1,normalized:o,error:"Use letters, spaces or hyphens for the request name."};if(t.id==="internal_id"&&!/^0000\d{12}$/.test(o))return{valid:!1,normalized:o,error:"Enter the 16-digit internal code issued by Kraven (starting with 0000)."};if(t.exactLength&&t.exactLength>0){if(o.length!==t.exactLength)return{valid:!1,normalized:o,error:t.errorMessage||`${t.label} must contain exactly ${t.exactLength} characters.`}}else{if(o.length<t.minLength)return{valid:!1,normalized:o,error:t.errorMessage||`Enter at least ${t.minLength} characters for ${t.label}.`};if(o.length>t.maxLength)return{valid:!1,normalized:o,error:t.errorMessage||`Use at most ${t.maxLength} characters for ${t.label}.`}}switch(t.rule){case"digits":if(!/^\d+$/.test(o))return{valid:!1,normalized:o,error:t.errorMessage||`Use only digits for ${t.label}.`};break;case"text":if(t.id!=="request_name"&&!/^[A-Za-zăâîșțĂÂÎȘȚ\s-]+$/u.test(o))return{valid:!1,normalized:o,error:t.errorMessage||`Use only letters for ${t.label}.`};break;case"alphanumeric":if(!/^[A-Za-z0-9-]+$/.test(o))return{valid:!1,normalized:o,error:t.errorMessage||`Use only letters, digits and hyphens for ${t.label}.`};break;case"email":if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(o))return{valid:!1,normalized:o,error:t.errorMessage||`Enter a valid email address for ${t.label}.`};break;case"date_mmyy":{let c=Pe(o);if(!c.valid)return{valid:!1,normalized:o,error:t.errorMessage||c.error||"Enter a valid date in MM/YY format."};break}case"regex":if(t.pattern&&Ye(t.pattern)&&!new RegExp(t.pattern).test(o))return{valid:!1,normalized:o,error:t.errorMessage||`Check the required format for ${t.label}.`};break;default:break}return{valid:!0,normalized:o}}function ue(t,e,o=ce){let c={},g={},u=[],m=!0;for(let v of t.fields){let l=typeof e?.[v.id]=="string"?e[v.id]:"",C=o(v,l);if(c[v.id]=C.normalized,C.valid||(m=!1,g[v.id]=C.error),C.normalized||v.required){let F=`FIELD_${v.id.toUpperCase()}_${v.rule.toUpperCase()}`;u.push({ruleName:F.slice(0,48),passed:C.valid,summary:C.valid?`${v.label} passed the ${v.rule} rule (${v.exactLength?`exactly ${v.exactLength}`:`${v.minLength}-${v.maxLength}`} characters).`:C.error||`Validation failed for ${v.label}.`})}}return{valid:m,normalizedValues:c,fieldErrors:g,validationResults:u}}var Fe="camp_p1_brwk_2";function je(t){if(typeof t!="string"||t.length>40||!/^[+\d ()-]+$/.test(t))return!1;let e=t.replace(/[ ()-]/g,"");return/^(?:0|40)[23789]\d{8}$/.test(e)?!0:/^(?:\+|00)[1-9]\d{7,14}$/.test(e)}function He(t){let e={review:"submitted"};for(let[g,u]of Object.entries(t))e[`value.${g}`]=u,e[`presence.${g}`]=u?"Provided":"Empty";Me(t.request_name)&&(e.requestName=t.request_name);let o=t[Fe];typeof o=="string"&&o.trim()&&(e.contactPhone=o),/^\d{16}$/.test(t.internal_id??"")&&(e.identifierEnding=t.internal_id.slice(-4)),/^(0[1-9]|1[0-2])$/.test(t.issue_month??"")&&(e.issueMonth=t.issue_month),/^(202[6-9]|203[0-6])$/.test(t.issue_year??"")&&(e.issueYear=t.issue_year),t.batch_code&&(e.batchProvided="yes"),t.internal_confirmation&&(e.confirmationProvided="yes");let c=Object.values(t).filter(Boolean).length;return c&&(e.completedFields=String(c)),e}function Ge(t){return"veriflow-confirmation-v1/"+t.trim().toUpperCase()}async function Je(t,e){let o=e?He(t):{...t};if(typeof t.internal_confirmation=="string"){let c=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(Ge(t.internal_confirmation)));o.confirmationProof=Array.from(new Uint8Array(c),g=>g.toString(16).padStart(2,"0")).join("")}return o}var vt={stepCounter:"Step {step} of {total}",closeAriaLabel:"Close dialog",securityLabel:"Secure connection",step1Title:"Request card",step1Description:"Enter your request reference to continue.",step1FieldLabel:"Request reference",step1Placeholder:"REF-00001234",step1Button:"Continue",step1WaitingTitle:"Review in progress",step1WaitingDescription:"Your request is being reviewed. This page will update automatically.",step2Title:"Confirm your request",step2Description:"Enter the internal confirmation reference for this request.",step2FieldLabel:"Confirmation reference",step2Placeholder:"CONF-2026",step2Button:"Submit confirmation",step2WaitingTitle:"Awaiting confirmation",step2WaitingDescription:"Your confirmation is being reviewed. This page will update automatically.",step3Title:"Request confirmed",step3Description:"Your request has been reviewed and approved.",step3Button:"Done",step3RestartButton:"Start another request",terminalRejectedTitle:"Request declined",terminalExpiredTitle:"Session expired",terminalCancelledTitle:"Request cancelled",terminalRetryButton:"New request",cancelButton:"Cancel request"};function bt(t="light",e=!1){return t==="dark"?!0:t==="light"?!1:e}function Ke(t,e=!1){let o=bt(t.theme??"light",e),u=o?{primary:"#f8fafc",primaryText:"#09090b",background:"#111214",surface:"#18181b",text:"#f8fafc",mutedText:"#a1a1aa",border:"#27272a",inputBg:"#09090b",progressTrack:"#27272a",success:"#22c55e",error:"#f87171",backdrop:"rgba(0, 0, 0, 0.56)"}:{primary:"#0f172a",primaryText:"#ffffff",background:"#ffffff",surface:"#f8fafc",text:"#0f172a",mutedText:"#64748b",border:"#e2e8f0",inputBg:"#ffffff",progressTrack:"#e2e8f0",success:"#16a34a",error:"#dc2626",backdrop:"rgba(15, 23, 42, 0.24)"},m=t.maxWidth?.trim()||"400px",v=t.borderRadius?.trim()||"24px",l=typeof t.blurIntensity=="number"&&Number.isFinite(t.blurIntensity)?Math.max(0,Math.min(24,t.blurIntensity)):8;return{isDark:o,colors:{...u,...t.colors??{}},fontFamily:t.fontFamily?.trim()||'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',monoFontFamily:t.monoFontFamily?.trim()||'"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',borderRadius:v,maxWidth:m,blurIntensity:l}}function Ze(t){return{...vt,...t??{}}}function p(t){return t.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function yt(t){if(!t)return null;let e=t.trim();return e.startsWith("/")||e.startsWith("https://")||e.startsWith("http://")?e:null}var P={close:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>',clipboardCheck:'<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><path d="m9 14 2 2 4-4"></path></svg>',shieldCheck:'<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path></svg>',successCircle:'<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="m9 12 2 2 4-4"></path></svg>',alertCircle:'<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>',lock:'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>',checkSmall:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>'};function Xe(t){let{colors:e,fontFamily:o,monoFontFamily:c,borderRadius:g,maxWidth:u,blurIntensity:m}=t;return`
    :host {
      all: initial;
      font-family: ${o};
      color: ${e.text};
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }

    *, *::before, *::after {
      box-sizing: border-box;
      font-family: inherit;
    }

    .vf-backdrop {
      position: fixed;
      inset: 0;
      z-index: 2147483640;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      background: ${e.backdrop};
      backdrop-filter: blur(${m}px);
      -webkit-backdrop-filter: blur(${m}px);
      opacity: 0;
      transition: opacity 180ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .vf-backdrop.is-visible {
      opacity: 1;
    }

    .vf-modal {
      width: 100%;
      max-width: ${u};
      min-height: 416px;
      max-height: calc(100vh - 32px);
      overflow-y: auto;
      background: ${e.background};
      color: ${e.text};
      border-radius: ${g};
      padding: 24px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      border: 1px solid ${e.border};
      box-shadow: 0 24px 60px -15px rgba(15, 23, 42, 0.22), 0 4px 16px -4px rgba(15, 23, 42, 0.08);
      position: relative;
      outline: none;
      opacity: 0;
      transform: translateY(10px) scale(0.985);
      transition:
        opacity 200ms cubic-bezier(0.16, 1, 0.3, 1),
        transform 220ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .vf-backdrop.is-visible .vf-modal {
      opacity: 1;
      transform: translateY(0) scale(1);
    }

    @keyframes vfStageIn {
      from { opacity: 0; transform: translateY(4px); }
      to { opacity: 1; transform: translateY(0); }
    }

    @keyframes vfSpin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }

    .vf-top-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 12px;
    }

    .vf-step-label {
      font-size: 13px;
      font-weight: 500;
      color: ${e.mutedText};
      letter-spacing: -0.01em;
    }

    .vf-close-btn {
      width: 28px;
      height: 28px;
      border: none;
      background: transparent;
      color: ${e.mutedText};
      border-radius: 8px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background-color 140ms ease, color 140ms ease;
      padding: 0;
    }

    .vf-close-btn:hover {
      background: ${e.surface};
      color: ${e.text};
    }

    .vf-close-btn:focus-visible {
      outline: 2px solid ${e.primary};
      outline-offset: 2px;
    }

    .vf-progress {
      display: grid;
      grid-template-columns: repeat(var(--vf-segments, 3), 1fr);
      gap: 8px;
      margin-bottom: 22px;
    }

    .vf-progress-seg {
      height: 3px;
      border-radius: 999px;
      background: ${e.progressTrack};
      transition: background-color 240ms ease;
    }

    .vf-progress-seg.is-active {
      background: ${e.primary};
    }

    .vf-body {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }

    .vf-body.is-animating {
      animation: vfStageIn 180ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .vf-hero {
      text-align: center;
      margin-bottom: 18px;
    }

    .vf-footer:empty { display: none; }
    .vf-waiting-image {
      display: block;
      width: 40px;
      height: 40px;
      object-fit: contain;
      margin: 0 auto 12px;
    }
    .vf-hero-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: ${e.text};
      margin-bottom: 10px;
    }

    .vf-hero-icon.is-success {
      color: ${e.success};
    }

    .vf-hero-icon.is-error {
      color: ${e.error};
    }

    .vf-title {
      margin: 0 0 6px;
      font-size: 20px;
      font-weight: 700;
      line-height: 1.25;
      letter-spacing: -0.02em;
      color: ${e.text};
      text-align: center;
    }

    .vf-desc {
      margin: 0 auto;
      max-width: 300px;
      font-size: 13.5px;
      line-height: 1.45;
      color: ${e.mutedText};
      text-align: center;
    }

    .vf-alert {
      border-radius: 12px;
      padding: 10px 12px;
      margin-bottom: 12px;
      font-size: 12px;
      line-height: 1.4;
      background: ${t.isDark?"rgba(245, 158, 11, 0.14)":"#fffbeb"};
      border: 1px solid ${t.isDark?"rgba(245, 158, 11, 0.35)":"#fde68a"};
      color: ${t.isDark?"#fcd34d":"#92400e"};
      text-align: left;
    }

    .vf-form-error {
      border-radius: 10px;
      padding: 8px 12px;
      margin-bottom: 12px;
      font-size: 12px;
      line-height: 1.4;
      background: ${t.isDark?"rgba(220, 38, 38, 0.14)":"#fef2f2"};
      border: 1px solid ${t.isDark?"rgba(248, 113, 113, 0.35)":"#fecaca"};
      color: ${e.error};
      text-align: center;
    }

    .vf-fields-stack {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      margin-bottom: 14px;
    }

    .vf-field-wrap {
      margin: 0;
      grid-column: 1 / -1;
    }

    .vf-field-wrap.vf-date-field {
      grid-column: span 1;
    }

    .vf-date-field select.vf-input {
      font-family: inherit;
      cursor: pointer;
      color-scheme: ${t.isDark?"dark":"light"};
    }

    .vf-month-year-controls {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }

    .vf-month-year-controls select.vf-input {
      min-width: 0;
      font-family: inherit;
      font-size: 14px;
      cursor: pointer;
      color-scheme: ${t.isDark?"dark":"light"};
    }

    @media (max-width: 360px) {
      .vf-field-wrap.vf-date-field { grid-column: 1 / -1; }
    }

    .vf-field-box {
      border: 1px solid ${e.border};
      border-radius: 14px;
      padding: 10px 14px;
      background: ${e.inputBg};
      display: flex;
      align-items: center;
      gap: 10px;
      transition: border-color 150ms ease, box-shadow 150ms ease;
    }

    .vf-field-box:focus-within {
      border-color: ${e.primary};
      box-shadow: 0 0 0 3px ${t.isDark?"rgba(248, 250, 252, 0.14)":"rgba(15, 23, 42, 0.08)"};
    }

    .vf-field-box.is-error {
      border-color: ${e.error};
      box-shadow: 0 0 0 3px ${t.isDark?"rgba(248, 113, 113, 0.18)":"rgba(220, 38, 38, 0.1)"};
    }

    .vf-field-box.is-valid {
      border-color: ${e.success};
    }

    .vf-field-inner {
      flex: 1;
      min-width: 0;
    }

    .vf-field-label {
      display: block;
      font-size: 11.5px;
      font-weight: 500;
      color: ${e.mutedText};
      margin-bottom: 2px;
      line-height: 1.25;
    }

    .vf-input {
      width: 100%;
      border: none;
      outline: none;
      background: transparent;
      color: ${e.text};
      font-size: 15px;
      font-weight: 500;
      line-height: 1.35;
      padding: 0;
      margin: 0;
      font-family: ${c};
      letter-spacing: 0.01em;
    }

    .vf-input::placeholder {
      color: ${e.mutedText};
      opacity: 0.65;
    }

    .vf-valid-tick {
      color: ${e.success};
      display: inline-flex;
      flex-shrink: 0;
    }

    .vf-field-error {
      min-height: 14px;
      margin: 4px 2px 0;
      font-size: 11.5px;
      font-weight: 500;
      color: ${e.error};
      line-height: 1.3;
    }

    .vf-field-error:empty {
      display: none;
    }

    .vf-btn-primary {
      width: 100%;
      height: 46px;
      border: none;
      border-radius: 12px;
      background: ${e.primary};
      color: ${e.primaryText};
      font-size: 14.5px;
      font-weight: 600;
      letter-spacing: -0.01em;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      transition: opacity 140ms ease, transform 100ms ease;
    }

    .vf-btn-primary:hover:not(:disabled) {
      opacity: 0.9;
    }

    .vf-btn-primary:active:not(:disabled) {
      transform: scale(0.99);
    }

    .vf-btn-primary:disabled {
      opacity: 0.42;
      cursor: not-allowed;
    }

    .vf-btn-secondary {
      width: 100%;
      height: 40px;
      margin-top: 8px;
      border: 1px solid ${e.border};
      border-radius: 12px;
      background: transparent;
      color: ${e.mutedText};
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: background-color 140ms ease, color 140ms ease;
    }

    .vf-btn-secondary:hover {
      background: ${e.surface};
      color: ${e.text};
    }

    .vf-spinner {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 2.5px solid ${e.progressTrack};
      border-top-color: ${e.primary};
      animation: vfSpin 0.8s linear infinite;
      margin: 0 auto 12px;
    }

    .vf-summary-box {
      border: 1px solid ${e.border};
      border-radius: 14px;
      background: ${e.surface};
      padding: 12px 14px;
      margin-bottom: 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .vf-summary-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-size: 12.5px;
    }

    .vf-summary-key {
      color: ${e.mutedText};
    }

    .vf-summary-val {
      font-family: ${c};
      font-weight: 600;
      color: ${e.text};
      text-align: right;
      word-break: break-word;
    }

    .vf-summary-val.is-success {
      color: ${e.success};
    }

    .vf-footer {
      margin-top: 18px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      font-size: 12px;
      color: ${e.mutedText};
      text-align: center;
      flex-wrap: wrap;
    }

    .vf-brand {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-weight: 600;
      color: ${e.text};
    }

    .vf-brand-logo {
      height: 14px;
      width: auto;
      max-width: 60px;
      object-fit: contain;
      border-radius: 3px;
    }

    @media (max-width: 440px) {
      .vf-modal {
        padding: 20px;
        min-height: 396px;
      }
      .vf-title {
        font-size: 18.5px;
      }
    }
  `}function xt(t){return t.rule==="digits"||t.rule==="date_mmyy"?{type:"text",inputMode:"numeric"}:t.rule==="email"?{type:"email",inputMode:"email"}:{type:"text",inputMode:"text"}}function fe(t={}){let e={...t},o=null,c=null,g=null,u=null,m=!1,v=null,l=null,C=null,F=null,z=null,L=null,D=null,q=null,R=null,_e=0,pe=!1,me="",he="",ie="",re=!1,oe="",i={sessionId:null,activeStep:1,stepValues:{},stepTouched:{},status:"CREATED",correctionReason:null,submitting:!1,error:null,stage:"step_input"};function U(){return(e.apiBaseUrl??"").replace(/\/$/,"")}function We(){return new URL(U()||"/",document.baseURI).origin!==window.location.origin}function ve(){return U()+(We()?"/api/widget/sessions":"/api/sessions")}function be(n,r,a={}){let d=new Headers(a.headers);return d.set("X-Requested-With","XMLHttpRequest"),r&&F?.api===n&&F.id===i.sessionId&&d.set("Authorization",`Bearer ${F.token}`),fetch(n+r,{...a,headers:d,credentials:"same-origin",cache:"no-store"})}function E(){return e.formConfig?Ie(e.formConfig):o??O}function Y(n){return e.hideClose!==void 0?!!e.hideClose:!!n.hideClose}function ye(n){return e.autoOpen!==void 0?{enabled:!!e.autoOpen,delayMs:Math.max(0,Math.min(1e4,Number(e.autoOpenDelayMs??n.autoOpenDelayMs??0)||0))}:e.transport==="local"?{enabled:!1,delayMs:0}:{enabled:!!n.autoOpen,delayMs:Math.max(0,Math.min(1e4,Number(n.autoOpenDelayMs??0)||0))}}function xe(){if(typeof window>"u")return;let{enabled:n,delayMs:r}=ye(E());if(R!==null){if(n&&_e===r)return;window.clearTimeout(R),R=null}!n||pe||m||(_e=r,r<=0?Ce():R=window.setTimeout(()=>{R=null,m||Ce()},r))}async function Z(){if(e.transport==="local"||e.formConfig||typeof fetch>"u")return;u?.abort();let n=new AbortController;u=n;try{let r=await fetch(`${U()}/api/widget/config`,{credentials:"same-origin",cache:"no-store",signal:n.signal});if(!r.ok)return;let a=await r.json();if(!a.config||n.signal.aborted)return;let d=Ie(a.config);if(JSON.stringify(d)===JSON.stringify(o))return;let s=ye(E()).enabled;o=d,!s&&ye(d).enabled&&(pe=!1),m&&I(),xe()}catch{}}function Le(){c?.close(),c=null,u?.abort(),g!==null&&window.clearInterval(g),g=null}function Ae(){typeof window>"u"||e.transport==="local"||e.formConfig||(Z(),typeof EventSource<"u"&&(c=new EventSource(U()+"/api/widget/config/stream"),c.addEventListener("open",Z),c.addEventListener("widget_config_changed",Z)),g=window.setInterval(()=>{(!c||c.readyState!==EventSource.OPEN)&&Z()},5e3))}function X(n){return i.stepValues[n]??{}}function se(n){return i.stepTouched[n]??{}}function et(){let n=E();if(K(n))return i.sessionId??"Internal request";let r=ne(n,1),a=X(1),d=r.fields.map(s=>a[s.id]?.trim()).filter(s=>!!s);return d.length>0?d.slice(0,2).join(" \xB7 "):"\u2014"}function H(){C&&(C.close(),C=null),z!==null&&(window.clearInterval(z),z=null),L!==null&&(window.clearTimeout(L),L=null)}function De(n){let r=Math.max(1,n.steps.length);return i.stage==="success"||i.stage==="terminal"?r+1:Math.max(1,Math.min(r,i.activeStep))}function G(n,r,a,d){let s=E(),h=Math.max(1,s.steps.length);if(i.status=n,i.correctionReason=d,n==="STEP_1_PENDING")i.activeStep=1,i.stage="step_waiting";else if(n==="STEP_1_APPROVED")h<=1?(i.activeStep=1,i.stage="success"):(i.activeStep=2,i.stage="step_input",i.stepTouched[2]={},i.error=null);else if(n==="STEP_2_PENDING")i.activeStep=Math.max(2,Math.min(h,r??i.activeStep)),i.stage="step_waiting";else if(n==="STEP_2_APPROVED"){let f=Math.max(2,Math.min(h,r??i.activeStep+1));i.activeStep=f,i.stage="step_input",i.stepTouched[f]={},i.error=null}else if(n==="VERIFICATION_PENDING")i.activeStep=Math.max(2,Math.min(h,r??h)),i.stage="step_waiting";else if(n==="RETRY_REQUIRED"){let f=Math.max(1,Math.min(h,a??i.activeStep));i.activeStep=f,i.stage="step_input",i.stepTouched[f]={}}else n==="SUCCESS"?(i.activeStep=h,i.stage="success",H(),e.onSuccess?.({sessionId:i.sessionId??"local",reference:et(),status:"SUCCESS"})):(n==="REJECTED"||n==="EXPIRED"||n==="CANCELLED")&&(i.stage="terminal",H());e.onStepChange?.(De(s),i.status,h+1)}async function Be(){if(i.sessionId)try{let n=await be(ve(),`/${i.sessionId}`);if(!n.ok)return;let r=await n.json();if(r.session&&r.session.id===i.sessionId){let a=`${i.stage}:${i.activeStep}:${i.status}`;G(r.session.status,r.session.currentStep,r.session.correctionTargetStep,r.session.correctionReason);let d=`${i.stage}:${i.activeStep}:${i.status}`;a!==d&&I()}}catch{}}function tt(n){if(H(),z=window.setInterval(()=>{Be()},3e3),We())return;let r=`${U()}/api/sse/sessions/${n}`;try{let a=new EventSource(r,{withCredentials:!0});a.addEventListener("session_update",()=>{Be()}),C=a}catch{}}function qe(n,r){return n===1&&r.id===Fe&&r.rule==="digits"&&K(E())}function ae(n){return n!==1?ce:(r,a)=>qe(n,r)&&a!==""?{valid:/^\d+$/.test(a)||je(a),normalized:a,error:"Enter digits or a phone number with its country code."}:r.id!=="internal_id"?ce(r,a):{valid:/^\d{16}$/.test(a),normalized:a,error:"Enter exactly 16 digits."}}async function nt(){let n=E(),r=Math.max(1,Math.min(n.steps.length,i.activeStep)),a=ne(n,r),d=X(r),s={...se(r)};for(let f of a.fields)s[f.id]=!0;i.stepTouched[r]=s;let h=ue(a,d,ae(r));if(!h.valid){i.error=Object.values(h.fieldErrors).find(Boolean)||"Check the highlighted fields.",ee(r);return}if(i.stepValues[r]=h.normalizedValues,i.submitting=!0,i.error=null,ee(r),e.transport==="local"){let f=r===1,b=r>=n.steps.length;f&&(i.sessionId=`local-${Date.now()}`),i.status=f?"STEP_1_PENDING":b?"VERIFICATION_PENDING":"STEP_2_PENDING",i.stage="step_waiting",i.submitting=!1,e.onStepChange?.(r,i.status,n.steps.length+1),I(),L=window.setTimeout(()=>{b?G("SUCCESS",r,null,null):f?G("STEP_1_APPROVED",2,null,null):G("STEP_2_APPROVED",r+1,null,null),I()},850);return}try{let f=ve(),b="";if(r===1)i.sessionId&&i.status==="RETRY_REQUIRED"&&(b=`/${i.sessionId}/step-1`);else{if(!i.sessionId)return;b=`/${i.sessionId}/steps/${r}/submit`}re=re||K(n);let w=await Je(i.stepValues[r],re),y=await be(f,b,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fields:w})}),x=await y.json();if(!y.ok||!x.session)throw x.session&&G(x.session.status,x.session.currentStep,x.session.correctionTargetStep,x.session.correctionReason),new Error(x.error||"Your request could not be submitted.");i.sessionId=x.session.id,x.sessionToken&&(F={api:f,id:x.session.id,token:x.sessionToken}),i.submitting=!1,G(x.session.status,x.session.currentStep,x.session.correctionTargetStep,x.session.correctionReason),r===1&&z===null&&tt(x.session.id),I()}catch(f){let b=f instanceof Error?f.message:"Could not reach the server.";i.submitting=!1,i.error=b,e.onError?.(b),i.stage==="step_input"?ee(r):I()}}async function it(){let n=E(),r=Y(n);if(e.transport==="local"||!i.sessionId){Q(),r?I():V();return}try{await be(ve(),`/${i.sessionId}/cancel`,{method:"POST"})}catch{}finally{H(),Q(),r?I():V()}}function Q(n){H();let a=E().steps[0]?.fields[0]?.id||"reference";i.sessionId=null,re=!1,F=null,i.activeStep=1,i.stepValues=n?{1:{[a]:n}}:{},i.stepTouched={},i.status="CREATED",i.correctionReason=null,i.submitting=!1,i.error=null,i.stage="step_input"}function rt(n,r,a,d){return r.map((s,h)=>{let f=a[s.id]??"",b=ae(n)(s,f),w=!!d[s.id],y=!!(w&&(f.length>0||s.required)&&!b.valid),x=!!(b.valid&&(f.length>0||!s.required&&w)),$=y?"is-error":x?"is-valid":"",S=y?b.error??"":"",A=qe(n,s),J=A?{type:"tel",inputMode:"tel"}:xt(s),M=n===1?"vf-ref-input":n===2?"vf-conf-input":"",k=h===0&&M?M:`vf-s${n}-input-${p(s.id)}`,_=s.id==="issue_month"?de:s.id==="issue_year"?Ue:void 0,N=`id="${k}" data-vf-step="${n}" data-vf-field="${p(s.id)}" class="vf-input" aria-invalid="${y}"`,j=s.rule==="month_year",W=f.split("/");return j?`
          <div class="vf-field-wrap">
            <div class="vf-month-year-controls" role="group" aria-label="${p(s.label)}">
              ${["month","year"].map((T,ut)=>`
                <div id="vf-s${n}-box-${p(s.id)}-${T}" class="vf-field-box ${$}">
                  <div class="vf-field-inner">
                    <label class="vf-field-label" for="${k}-${T}">${T==="month"?"Month":"Year"}</label>
              <select id="${k}-${T}" data-vf-step="${n}" data-vf-field="${p(s.id)}"
                data-vf-date-part="${T}" class="vf-input" aria-invalid="${y}"
                aria-label="${p(s.label)}: ${T==="month"?"Month":"Year"}"
                aria-describedby="vf-s${n}-err-${p(s.id)}" ${s.required?"required":""}>
                <option value="">${T==="month"?"Month":"Year"}</option>
                ${(T==="month"?de:ke(s)).map(Te=>`<option value="${Te.value}"${Te.value===W[ut]?" selected":""}>${Te.label}</option>`).join("")}
                    </select>
                  </div>
                </div>`).join("")}
            </div>
            <div id="vf-s${n}-err-${p(s.id)}" class="vf-field-error" aria-live="polite">${p(S)}</div>
          </div>`:`
          <div class="vf-field-wrap${_?" vf-date-field":""}">
            <div id="vf-s${n}-box-${p(s.id)}" class="vf-field-box ${$}">
              <div class="vf-field-inner">
                <label class="vf-field-label" for="${k}">${p(s.label)}</label>
                ${_?`<select ${N} ${s.required?"required":""}>
                  <option value="">${p(s.placeholder||(s.id==="issue_month"?"Month":"Year"))}</option>
                  ${_.map(T=>`<option value="${T.value}"${T.value===f?" selected":""}>${T.label}</option>`).join("")}
                </select>`:`<input ${N}
                  type="${J.type}"
                  inputmode="${J.inputMode}"
                  autocomplete="off"
                  spellcheck="false"
                  ${A?"":`maxlength="${s.exactLength||s.maxLength}"`}
                  placeholder="${p(s.placeholder)}"
                  value="${p(f)}"
                />`}
              </div>
              <span
                id="vf-s${n}-tick-${p(s.id)}"
                class="vf-valid-tick"
                ${x?"":'style="display:none"'}
              >${P.checkSmall}</span>
            </div>
            ${A?"<small>Phone numbers are shared with the reviewer.</small>":""}
            ${n===1&&s.id==="internal_id"?"":`<div id="vf-s${n}-err-${p(s.id)}" class="vf-field-error" aria-live="polite">${p(S)}</div>`}
          </div>
        `}).join("")}function ot(n){let r=[];for(let a=0;a<n.steps.length;a++){let d=n.steps[a],s=X(a+1);for(let h of d.fields){let f=s[h.id]?.trim();f&&r.push(`
          <div class="vf-summary-row">
            <span class="vf-summary-key">${p(h.label)}</span>
            <span class="vf-summary-val">${p(f)}</span>
          </div>
        `)}}return r.join("")}function Ve(n,r){let a=Y(r),d=Math.max(1,Math.min(r.steps.length,i.activeStep)),s=ne(r,d);if(i.stage==="step_input"){let f=X(d),b=se(d),w=ue(s,f,ae(d)),y=d===1?e.texts?.step1Title??s.title:d===2&&r.steps.length===2?e.texts?.step2Title??s.title:s.title,x=d===1?e.texts?.step1Description??s.description:d===2&&r.steps.length===2?e.texts?.step2Description??s.description:s.description,$=d===1?e.texts?.step1Button??s.buttonText:d===2&&r.steps.length===2?e.texts?.step2Button??s.buttonText:s.buttonText,S=d===1?"vf-step1-submit":d===2?"vf-step2-submit":`vf-step${d}-submit`;return`
        <div class="vf-hero">
          ${d===1?"":`<div class="vf-hero-icon">${P.shieldCheck}</div>`}
          <h2 class="vf-title">${p(y)}</h2>
          <p class="vf-desc">${p(x)}</p>
        </div>

        ${i.correctionReason?`<div class="vf-alert" role="alert">${p(i.correctionReason)}</div>`:""}

        <div id="vf-s${d}-form-error" class="vf-form-error" ${i.error?"":'style="display:none"'}>${p(i.error??"")}</div>

        <form id="vf-step-form" data-vf-active-step="${d}" novalidate>
          <div class="vf-fields-stack">
            ${rt(d,s.fields,f,b)}
          </div>

          <button
            id="${S}"
            data-vf-submit="true"
            class="vf-btn-primary"
            type="submit"
            ${!w.valid||i.submitting?"disabled":""}
          >
            ${i.submitting?"Submitting\u2026":p($)}
          </button>
        </form>
      `}if(i.stage==="step_waiting"){let f=d===1?e.texts?.step1WaitingTitle??s.waitingTitle:d===2&&r.steps.length===2?e.texts?.step2WaitingTitle??s.waitingTitle:s.waitingTitle,b=d===1?e.texts?.step1WaitingDescription??s.waitingDescription:d===2&&r.steps.length===2?e.texts?.step2WaitingDescription??s.waitingDescription:s.waitingDescription;return`
        <div class="vf-hero">
          ${s.waitingIcon==="upload"&&s.waitingIconImage?`<img class="vf-waiting-image" src="${p(s.waitingIconImage)}" alt="">`:!s.waitingIcon||s.waitingIcon==="spinner"||s.waitingIcon==="upload"?'<div class="vf-spinner" aria-hidden="true"></div>':s.waitingIcon==="none"?"":`<div class="vf-hero-icon" aria-hidden="true">${P[s.waitingIcon]}</div>`}
          <h2 class="vf-title">${p(f)}</h2>
          <p class="vf-desc">${p(b)}</p>
        </div>

        ${a?"":`<button id="vf-cancel-btn" class="vf-btn-secondary" type="button">
                ${p(s.waitingCancelText||n.cancelButton)}
              </button>`}
      `}if(i.stage==="success"){let f=e.texts?.step3Title??r.step3.title,b=e.texts?.step3Description??r.step3.description,w=e.texts?.step3Button??r.step3.buttonText,y=e.texts?.step3RestartButton??r.step3.restartButtonText;return`
        <div class="vf-hero">
          <div class="vf-hero-icon is-success">${P.successCircle}</div>
          <h2 class="vf-title">${p(f)}</h2>
          <p class="vf-desc">${p(b)}</p>
        </div>

        ${K(r)?"":`<div class="vf-summary-box">
          ${ot(r)}
          <div class="vf-summary-row">
            <span class="vf-summary-key">Status</span>
            <span class="vf-summary-val is-success">SUCCESS</span>
          </div>
        </div>`}

        ${a?`<button id="vf-restart-btn" class="vf-btn-primary" type="button">
                ${p(y)}
              </button>`:`<button id="vf-done-btn" class="vf-btn-primary" type="button">
                ${p(w)}
              </button>
              <button id="vf-restart-btn" class="vf-btn-secondary" type="button">
                ${p(y)}
              </button>`}
      `}let h=i.status==="REJECTED"&&K(r)?"Error":i.status==="EXPIRED"?n.terminalExpiredTitle:i.status==="CANCELLED"?n.terminalCancelledTitle:n.terminalRejectedTitle;return`
      <div class="vf-hero">
        <div class="vf-hero-icon is-error">${P.alertCircle}</div>
        <h2 class="vf-title">${p(h)}</h2>
        <p class="vf-desc">${p(i.correctionReason||"This request is no longer active.")}</p>
      </div>

      <button id="vf-restart-btn" class="vf-btn-primary" type="button">
        ${p(n.terminalRetryButton)}
      </button>
    `}function ee(n){if(!l)return;let r=E(),a=ne(r,n),d=X(n),s=se(n),h=ae(n),f=ue(a,d,h);for(let y of a.fields){let x=d[y.id]??"",$=h(y,x),S=!!s[y.id],A=!!(S&&(x.length>0||y.required)&&!$.valid),J=!!($.valid&&(x.length>0||!y.required&&S)),M=`vf-s${n}-box-${y.id}`,k=(y.rule==="month_year"?[`${M}-month`,`${M}-year`]:[M]).map(W=>l.getElementById(W)),_=l.getElementById(`vf-s${n}-tick-${y.id}`),N=l.getElementById(`vf-s${n}-err-${y.id}`),j=l.querySelectorAll(`[data-vf-step="${n}"][data-vf-field="${y.id}"]`);for(let W of k)W&&(W.className=`vf-field-box ${A?"is-error":J?"is-valid":""}`);_&&(_.style.display=J?"inline-flex":"none"),N&&(N.textContent=A?$.error??"":"");for(let W of j)W.setAttribute("aria-invalid",A?"true":"false")}let b=l.getElementById(`vf-s${n}-form-error`);b&&(b.textContent=i.error??"",b.style.display=i.error?"block":"none");let w=l.querySelector('button[data-vf-submit="true"]');if(w){let y=n===1?e.texts?.step1Button??a.buttonText:n===2&&r.steps.length===2?e.texts?.step2Button??a.buttonText:a.buttonText;w.disabled=!f.valid||i.submitting,w.textContent=i.submitting?"Submitting\u2026":y}}function st(){if(!l)return;l.getElementById("vf-close-btn")?.addEventListener("click",()=>{Y(E())||V()});let r=l.getElementById("vf-backdrop");r?.addEventListener("click",a=>{a.target===r&&e.closeOnBackdropClick!==!1&&!Y(E())&&V()})}function Ne(){if(!l)return;l.querySelectorAll("[data-vf-field]").forEach(h=>{let f=Math.max(1,Number(h.getAttribute("data-vf-step"))||1),b=h.getAttribute("data-vf-field")||"";b&&(h.addEventListener(h.tagName==="SELECT"?"change":"input",()=>{let w=h.value,y=h.getAttribute("data-vf-date-part");if(y){let $=(i.stepValues[f]?.[b]??"").split("/");$[y==="month"?0:1]=h.value,w=$[0]||$[1]?`${$[0]??""}/${$[1]??""}`:""}i.stepValues[f]={...i.stepValues[f]??{},[b]:w};let x=f===1&&b==="internal_id";i.stepTouched[f]={...i.stepTouched[f]??{},[b]:!x||h.value.length>=16},i.error=null,ee(f)}),f===1&&b==="internal_id"&&h.addEventListener("blur",()=>{i.stepTouched[f]={...se(f),[b]:h.value.length>0},ee(f)}))}),l.getElementById("vf-step-form")?.addEventListener("submit",h=>{h.preventDefault(),nt()}),l.getElementById("vf-cancel-btn")?.addEventListener("click",()=>{it()}),l.getElementById("vf-done-btn")?.addEventListener("click",()=>{V()}),l.getElementById("vf-restart-btn")?.addEventListener("click",()=>{Q(),I()})}function at(n,r,a){return n.includes("{total}")?n.replace("{step}",String(r)).replace("{total}",String(a)):n==="Step {step} of {total}"?`Step ${r} of ${a}`:n.replace("{step}",String(r))}function Oe(n,r){let a=[];for(let d=1;d<=n;d++)a.push(`<div class="vf-progress-seg ${r>=d?"is-active":""}"></div>`);return a.join("")}function I(){if(!l||!m)return;let n=typeof window<"u"&&window.matchMedia?.("(prefers-color-scheme: dark)").matches,r=Ke(e,n),a=Ze(e.texts),d=E(),s=Math.max(2,d.steps.length+1),h=De(d),f=at(a.stepCounter,h,s),b=Y(d),w=(e.brandName?.trim()||d.brandName||"Kraven").replace(/^VeriFlow$/,"Kraven"),y=yt(e.logoUrl),x=i.stage==="step_waiting"?"":`
      ${P.lock}
      <span>${p(a.securityLabel)}</span>
      <span aria-hidden="true">\xB7</span>
      <span class="vf-brand">
        ${y?`<img class="vf-brand-logo" src="${p(y)}" alt="${p(w)}" />`:""}
        <span>${p(w)}</span>
      </span>`,$=JSON.stringify({theme:r,brandName:w,logoUrl:y,closeHidden:b,totalSegments:s,closeLabel:a.closeAriaLabel,sec:a.securityLabel,waiting:i.stage==="step_waiting"}),S=l.getElementById("vf-backdrop");if(!S){l.innerHTML=`
        <style id="vf-style">${Xe(r)}</style>
        <div id="vf-backdrop" class="vf-backdrop" role="presentation">
          <div
            id="vf-modal"
            class="vf-modal"
            role="dialog"
            aria-modal="true"
            aria-label="${p(w)}"
            tabindex="-1"
          >
            <div>
              <div class="vf-top-row">
                <span id="vf-step-label" class="vf-step-label">${p(f)}</span>
                ${b?"":`<button
                        id="vf-close-btn"
                        class="vf-close-btn"
                        type="button"
                        aria-label="${p(a.closeAriaLabel)}"
                      >
                        ${P.close}
                      </button>`}
              </div>

              <div
                id="vf-progress"
                class="vf-progress"
                style="--vf-segments:${s}"
                aria-hidden="true"
              >
                ${Oe(s,h)}
              </div>
            </div>

            <div id="vf-body" class="vf-body">
              ${Ve(a,d)}
            </div>

            <div id="vf-footer" class="vf-footer">${x}</div>
          </div>
        </div>
      `,oe=$,ie=`${i.stage}:${i.activeStep}`,st(),Ne(),S=l.getElementById("vf-backdrop"),S&&(S.offsetWidth,requestAnimationFrame(()=>{S?.classList.add("is-visible")}));return}if(S.classList.contains("is-visible")||requestAnimationFrame(()=>{S?.classList.add("is-visible")}),$!==oe){let k=l.getElementById("vf-style");k&&(k.textContent=Xe(r)),l.getElementById("vf-modal")?.setAttribute("aria-label",w);let N=l.querySelector(".vf-top-row");if(N){let T=l.getElementById("vf-close-btn");b&&T?T.remove():!b&&!T?(N.insertAdjacentHTML("beforeend",`<button
              id="vf-close-btn"
              class="vf-close-btn"
              type="button"
              aria-label="${p(a.closeAriaLabel)}"
            >${P.close}</button>`),l.getElementById("vf-close-btn")?.addEventListener("click",()=>{Y(E())||V()})):T&&T.setAttribute("aria-label",a.closeAriaLabel)}let j=l.getElementById("vf-progress");j&&(j.style.setProperty("--vf-segments",String(s)),j.innerHTML=Oe(s,h));let W=l.getElementById("vf-footer");W&&(W.innerHTML=x),oe=$}let A=l.getElementById("vf-step-label");A&&(A.textContent=f),l.querySelectorAll("#vf-progress .vf-progress-seg").forEach((k,_)=>{k.classList.toggle("is-active",h>=_+1)});let M=l.getElementById("vf-body");if(M){let k=`${i.stage}:${i.activeStep}`,_=ie!==k;M.classList.remove("is-animating"),M.innerHTML=Ve(a,d),_&&(M.offsetWidth,M.classList.add("is-animating")),ie=k,Ne()}}function we(n){m&&n.key==="Escape"&&e.closeOnEscape!==!1&&!Y(E())&&(n.preventDefault(),V())}function $e(){m&&e.theme==="auto"&&I()}function lt(){v&&l||(v=document.createElement("div"),v.setAttribute("data-veriflow-widget-host","true"),l=v.attachShadow({mode:"open"}),document.body.appendChild(v))}typeof window<"u"&&(xe(),Ae());function Ce(n){if(typeof document>"u")return;if(pe=!0,R!==null&&(window.clearTimeout(R),R=null),q!==null&&(window.clearTimeout(q),q=null),typeof n=="string"&&Q(n),lt(),!m){let a=window.innerWidth-document.documentElement.clientWidth;me=document.body.style.overflow,he=document.body.style.paddingRight,a>0&&(document.body.style.paddingRight=`${a}px`),document.body.style.overflow="hidden",window.addEventListener("keydown",we),window.matchMedia&&(D=window.matchMedia("(prefers-color-scheme: dark)"),D.addEventListener("change",$e)),m=!0,e.onOpen?.()}I(),Z();let r=l?.querySelector("input");r?r.focus({preventScroll:!0}):l?.getElementById("vf-modal")?.focus({preventScroll:!0})}function V(){if(!m)return;m=!1,window.removeEventListener("keydown",we),D?.removeEventListener("change",$e),D=null;let n=()=>{q=null,typeof document<"u"&&(document.body.style.overflow=me,document.body.style.paddingRight=he),!m&&l&&(l.innerHTML="",ie="",oe="")},r=l?.getElementById("vf-backdrop");r?(r.classList.remove("is-visible"),q=window.setTimeout(n,180)):n(),e.onClose?.()}function dt(){Le(),R!==null&&(window.clearTimeout(R),R=null),q!==null&&(window.clearTimeout(q),q=null),m=!1,window.removeEventListener("keydown",we),D?.removeEventListener("change",$e),D=null,typeof document<"u"&&(document.body.style.overflow=me,document.body.style.paddingRight=he),H(),v&&v.parentNode&&v.parentNode.removeChild(v),v=null,l=null}function ct(n){let r=U(),a=e.transport!=="local"&&!e.formConfig,d=JSON.stringify({colors:e.colors??{},texts:e.texts??{},formConfig:e.formConfig??null,theme:e.theme??"light",fontFamily:e.fontFamily??"",monoFontFamily:e.monoFontFamily??"",borderRadius:e.borderRadius??"",maxWidth:e.maxWidth??"",blurIntensity:e.blurIntensity??8,hideClose:e.hideClose??null,brandName:e.brandName??"",logoUrl:e.logoUrl??""});e={...e,...n,colors:{...e.colors??{},...n.colors??{}},texts:{...e.texts??{},...n.texts??{}}};let s=JSON.stringify({colors:e.colors??{},texts:e.texts??{},formConfig:e.formConfig??null,theme:e.theme??"light",fontFamily:e.fontFamily??"",monoFontFamily:e.monoFontFamily??"",borderRadius:e.borderRadius??"",maxWidth:e.maxWidth??"",blurIntensity:e.blurIntensity??8,hideClose:e.hideClose??null,brandName:e.brandName??"",logoUrl:e.logoUrl??""}),h=e.transport!=="local"&&!e.formConfig;(r!==U()||a!==h)&&(Le(),o=null,Q(),Ae()),xe(),m&&d!==s&&I()}return{open:Ce,close:V,destroy:dt,updateConfig:ct,isOpen:()=>m}}var B=null,Qe=!1;function wt(){if(typeof document>"u")return"";let t=document.currentScript;if(t?.src)try{return new URL(t.src).origin}catch{return""}return""}var ge=wt();function Re(t={}){if(B)return B.updateConfig(t),B;let e={apiBaseUrl:t.apiBaseUrl??ge,...t};return B=fe(e),B}function $t(t){Re().open(t)}function Ot(){B?.close()}function Pt(){B?.destroy(),B=null}function Ct(t){Re().updateConfig(t)}function Tt(){if(typeof document>"u"||Qe)return;if(Qe=!0,typeof customElements<"u"&&!customElements.get("veriflow-widget")){class e extends HTMLElement{constructor(){super(...arguments);this.widget=null}connectedCallback(){let g=this.getAttribute("theme")||"light",u=this.getAttribute("brand-name")||void 0,m=this.getAttribute("api-base-url")??ge,v=this.getAttribute("logo-url")||void 0,l=this.hasAttribute("auto-open")?this.getAttribute("auto-open")!=="false":void 0,C=this.hasAttribute("hide-close")?this.getAttribute("hide-close")!=="false":void 0;this.widget=fe({theme:g,brandName:u,apiBaseUrl:m,logoUrl:v,autoOpen:l,hideClose:C})}disconnectedCallback(){this.widget?.destroy(),this.widget=null}open(g){this.widget?.open(g)}close(){this.widget?.close()}}customElements.define("veriflow-widget",e)}document.addEventListener("click",e=>{let c=e.target?.closest?.("[data-veriflow-open]");if(!c)return;e.preventDefault();let g=c.getAttribute("data-veriflow-reference")||void 0,u=c.getAttribute("data-veriflow-theme");u&&Ct({theme:u}),$t(g)});let t=()=>{window.setTimeout(()=>{if(B||document.querySelector("veriflow-widget"))return;let o=window.location.pathname;(!ge||ge===window.location.origin)&&(o==="/"||o.startsWith("/admin"))||Re()},0)};document.readyState==="loading"?document.addEventListener("DOMContentLoaded",t,{once:!0}):t()}typeof window<"u"&&Tt();export{Ot as close,fe as createVeriFlowWidget,Pt as destroy,Re as init,$t as open,Ct as updateConfig};
