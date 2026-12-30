(function(){
  if(!window.KQ_LOGO) return;
  const fix=()=>document.querySelectorAll('img[src="assets/logo.webp"]').forEach(i=>i.src=window.KQ_LOGO);
  fix(); new MutationObserver(fix).observe(document.body,{childList:true,subtree:true});
})();
