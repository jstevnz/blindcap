export function photoDate(value:unknown):string|null {
 if(value==null||value==='')return null;
 if(typeof value!=='string')throw new Error('Choose a valid photo date and time.');
 const normalized=value.trim().replace(/^(\d{4}):(\d{2}):(\d{2}) /,'$1-$2-$3T');
 const match=normalized.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
 if(!match)throw new Error('Choose a valid photo date and time.');
 const [y,m,d,h,min,s]=match.slice(1).map(v=>Number(v??0));const dt=new Date(Date.UTC(y,m-1,d,h,min,s));
 if(y<1900||y>2200||dt.getUTCFullYear()!==y||dt.getUTCMonth()!==m-1||dt.getUTCDate()!==d||h>23||min>59||s>59)throw new Error('Choose a valid photo date and time.');
 return `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]??'00'}`;
}
export function resizedPhoto(width:number,height:number,longest:number){
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1)throw new Error('This photo could not be read.');
 const scale=Math.min(1,longest/Math.max(width,height));return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}
/** Verify still WebP dimensions and reject retained EXIF/XMP and animation. */
export function webpDimensions(b:Uint8Array){
 const text=(o:number,n:number)=>String.fromCharCode(...b.subarray(o,o+n)),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 const fail=()=>{throw new Error('Upload a valid, resized WebP photo.');};
 if(b.length<30||text(0,4)!=='RIFF'||text(8,4)!=='WEBP'||v.getUint32(4,true)+8!==b.length)fail();
 let size:{width:number;height:number}|undefined,canvas:typeof size,images=0;
 for(let o=12;o<b.length;){if(o+8>b.length)fail();const type=text(o,4),len=v.getUint32(o+4,true),p=o+8;if(p+len>b.length)fail();
  if(['EXIF','XMP ','ANIM','ANMF'].includes(type))fail();
  if(type==='VP8X'){if(len!==10||(b[p]&0x0e))fail();canvas={width:1+b[p+4]+(b[p+5]<<8)+(b[p+6]<<16),height:1+b[p+7]+(b[p+8]<<8)+(b[p+9]<<16)};}
  if(type==='VP8 '){if(len<10||(b[p]&1)||b[p+3]!==0x9d||b[p+4]!==1||b[p+5]!==0x2a)fail();size={width:v.getUint16(p+6,true)&0x3fff,height:v.getUint16(p+8,true)&0x3fff};images++;}
  if(type==='VP8L'){if(len<5||b[p]!==0x2f||(b[p+4]>>5)!==0)fail();size={width:1+b[p+1]+((b[p+2]&0x3f)<<8),height:1+(b[p+2]>>6)+(b[p+3]<<2)+((b[p+4]&15)<<10)};images++;}
  o=p+len+(len%2);if(o>b.length)fail();
 }
 if(!size||images!==1||!size.width||!size.height||canvas&&(canvas.width!==size.width||canvas.height!==size.height))fail();return size!;
}
