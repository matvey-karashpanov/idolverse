import{j as n}from"./jsx-runtime-Cf8x2fCZ.js";import{r as o}from"./index-BlmOqGMO.js";import{c as E}from"./createLucideIcon-U94AmjbV.js";import"./index-yBjzXJbu.js";/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const T=E("Heart",[["path",{d:"M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z",key:"c3ymky"}]]);function y({type:t,id:s,label:h}){const[e,l]=o.useState(!1),[v,w]=o.useState(!1),[b,u]=o.useState(!1),[d,r]=o.useState("");o.useEffect(()=>{let i=!0;return fetch("/api/favorites").then(async c=>{if(!i||c.status===401||!c.ok)return;const x=await c.json();w(!0),l(x.some(p=>p.type===t&&p.id===s))}).catch(()=>{}),()=>{i=!1}},[t,s]);const S=async()=>{if(!v){r("Войдите в аккаунт через значок профиля, чтобы сохранять избранное.");return}u(!0),r("");try{if(!(await fetch(e?`/api/favorites/${t}/${encodeURIComponent(s)}`:"/api/favorites",{method:e?"DELETE":"POST",...e?{}:{headers:{"Content-Type":"application/json"},body:JSON.stringify({type:t,id:s})}})).ok){r("Не удалось обновить избранное.");return}l(!e)}catch{r("Не удалось связаться с сервером.")}finally{u(!1)}};return n.jsxs("div",{className:"favorite-control",children:[n.jsxs("button",{type:"button",className:`button secondary favorite-button ${e?"is-favorite":""}`,onClick:()=>void S(),disabled:b,"aria-label":`${e?"Убрать из избранного":"Добавить в избранное"}: ${h}`,"aria-pressed":e,children:[n.jsx(T,{size:17,fill:e?"currentColor":"none"}),e?"В избранном":"В избранное"]}),d&&n.jsx("small",{role:"status",children:d})]})}y.__docgenInfo={description:"",methods:[],displayName:"FavoriteToggle",props:{type:{required:!0,tsType:{name:"union",raw:"'idol' | 'group' | 'agency'",elements:[{name:"literal",value:"'idol'"},{name:"literal",value:"'group'"},{name:"literal",value:"'agency'"}]},description:""},id:{required:!0,tsType:{name:"string"},description:""},label:{required:!0,tsType:{name:"string"},description:""}}};const I={title:"Components/FavoriteToggle",component:y,args:{type:"idol",id:"storybook-idol",label:"S.Coups"},parameters:{layout:"padded"}},a={beforeEach:()=>{const t=window.fetch;return window.fetch=async()=>new Response("{}",{status:401}),()=>{window.fetch=t}}};var f,m,g;a.parameters={...a.parameters,docs:{...(f=a.parameters)==null?void 0:f.docs,source:{originalSource:`{
  beforeEach: () => {
    const originalFetch = window.fetch;
    window.fetch = async () => new Response('{}', {
      status: 401
    });
    return () => {
      window.fetch = originalFetch;
    };
  }
}`,...(g=(m=a.parameters)==null?void 0:m.docs)==null?void 0:g.source}}};const O=["SignedOut"];export{a as SignedOut,O as __namedExportsOrder,I as default};
