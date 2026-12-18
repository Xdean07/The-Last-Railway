import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const p = await b.newPage();
await p.setContent('<canvas id=c></canvas>');
console.log(await p.evaluate(()=>{const g=document.getElementById('c').getContext('webgl2');return g? g.getParameter(g.VERSION)+' '+g.getParameter(g.MAX_TEXTURE_SIZE)+' float:'+!!g.getExtension('EXT_color_buffer_float'):'none'}));
await b.close();
