export const CHAVE_TEMA = "finlogic-tema";
export const EVENTO_TEMA = "finlogic:tema";

/**
 * Roda no <head>, antes de a página aparecer, para não piscar no tema errado.
 * Também acompanha o aparelho quando ele troca de tema no modo automático.
 */
export const SCRIPT_TEMA = `(function(){
var m=matchMedia("(prefers-color-scheme: dark)");
function a(){var t="auto";try{t=localStorage.getItem("${CHAVE_TEMA}")||"auto"}catch(e){}
var d=t==="escuro"||(t!=="claro"&&m.matches);
document.documentElement.dataset.tema=d?"escuro":"claro";
var c=document.querySelector('meta[name="theme-color"]');if(c)c.content=d?"#0b1419":"#f3f6f5";}
a();document.addEventListener("DOMContentLoaded",a);
m.addEventListener("change",a);addEventListener("${EVENTO_TEMA}",a);addEventListener("storage",a);
})()`;
