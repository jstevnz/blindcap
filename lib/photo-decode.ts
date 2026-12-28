type HeicDecoder=(file:File)=>Promise<ImageBitmap>;

export async function isHeicPhoto(file:File){
 if(/\.(heic|heif)$/i.test(file.name)||/^image\/(heic|heif)(-sequence)?$/i.test(file.type))return true;
 const header=new Uint8Array(await file.slice(0,256).arrayBuffer()),text=new TextDecoder('ascii');
 if(text.decode(header.slice(4,8))!=='ftyp')return false;
 const size=new DataView(header.buffer).getUint32(0); // Examine compatible brands, not just the major brand.
 for(let offset=8;offset+4<=Math.min(size,header.length);offset+=4){if(offset===12)continue;if(/^(heic|heix|hevc|hevx|heim|heis|hevm|hevs)$/.test(text.decode(header.slice(offset,offset+4))))return true;}
 return false;
}

async function convertHeic(file:File){
 // Loaded only when native decoding fails. The CSP build uses a background worker without eval.
 const {heicTo}=await import('heic-to/csp');
 return heicTo({blob:file,type:'bitmap'});
}

export async function decodePhoto(file:File,heicDecoder:HeicDecoder=convertHeic):Promise<ImageBitmap>{
 try{return await createImageBitmap(file,{imageOrientation:'from-image'});}catch{}
 if(await isHeicPhoto(file)){
  try{return await heicDecoder(file);}catch{throw new Error('This HEIC photo could not be converted. Try selecting it again or exporting it as a JPEG.');}
 }
 throw new Error('Your browser could not read this photo. Choose a JPEG, PNG, WebP or HEIC photo.');
}
