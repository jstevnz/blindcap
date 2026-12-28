import {parse} from 'exifr';
import {photoDate,resizedPhoto} from './photo-metadata';
export type PreparedPhoto={full:Blob;thumbnail:Blob;capturedAt:string|null;preview:string;originalBytes:number};
export async function photoCaptureTime(file:File){
 try{const tags=await parse(file,{pick:['DateTimeOriginal','CreateDate','DateTime'],reviveValues:false});for(const key of ['DateTimeOriginal','CreateDate','DateTime'])if(tags?.[key]){try{return photoDate(tags[key]);}catch{}}}catch{}return null;
}
export async function preparePhoto(file:File):Promise<PreparedPhoto>{
 const capturedAt=await photoCaptureTime(file);let image:ImageBitmap;
 try{image=await createImageBitmap(file,{imageOrientation:'from-image'});}catch{throw new Error('Your browser could not read this photo. Try a JPEG, PNG or WebP version, especially for HEIC/HEIF images.');}
 try{
  async function converted(longest:number,quality:number,maxBytes:number){
   const size=resizedPhoto(image.width,image.height,longest),canvas=document.createElement('canvas');canvas.width=size.width;canvas.height=size.height;
   const context=canvas.getContext('2d');if(!context)throw new Error('Photo preparation is unavailable in this browser.');context.drawImage(image,0,0,size.width,size.height);
   for(const q of [quality,quality-0.15,quality-0.3]){const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/webp',q));if(!blob||blob.type!=='image/webp')throw new Error('This browser cannot prepare WebP photos. Try a current browser.');if(blob.size<=maxBytes)return blob;}
   throw new Error('This photo is still too large after compression. Try another version.');
  }
  const full=await converted(1600,.82,1572864),thumbnail=await converted(400,.72,163840);
  const preview=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('Photo preview failed.'));reader.readAsDataURL(thumbnail);});
  return {full,thumbnail,capturedAt,preview,originalBytes:file.size};
 }finally{image.close();}
}
