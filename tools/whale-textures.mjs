import fs from 'node:fs';
import path from 'node:path';
export const whaleTextures={name:'whale-offline-textures',setup(build){
 build.onLoad({filter:/\.webp$/},({path:file})=>{
   const packed=path.resolve('assets/side/v3/packed',path.basename(file,'.webp')+'.avif');
   if(!fs.existsSync(packed))return;
   const bytes=fs.readFileSync(packed);if(bytes.length>=fs.statSync(file).size)return;
   return {loader:'js',contents:'export default '+JSON.stringify('data:image/avif;base64,'+bytes.toString('base64'))};
 });
}};