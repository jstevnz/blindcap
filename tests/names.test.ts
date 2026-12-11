import test from "node:test";
import assert from "node:assert/strict";
import {eventNames,profileName} from "../lib/names";
import {profileFields,publicProfile} from "../lib/community";

test("event labels use first names, initials for duplicates, full names when initials also collide",()=>{
 const people=[{id:"1",name:"Old alias",firstName:"Jeff",lastName:"Stevens"},{id:"2",name:"Kim Carter"}];
 assert.deepEqual(eventNames(people),{"1":"Jeff","2":"Kim"});
 people.push({id:"3",name:"jeff Barth"});
 assert.deepEqual(eventNames(people),{"1":"Jeff S.","2":"Kim","3":"jeff B."});
 people.push({id:"4",name:"Jeff Smith"});
 assert.deepEqual(eventNames(people),{"1":"Jeff Stevens","2":"Kim","3":"jeff B.","4":"Jeff Smith"});
 assert.deepEqual(eventNames([{id:"1",name:"Alex"},{id:"2",name:"Alex Smith"}]),{"1":"Alex","2":"Alex S."});
});
test("canonical profile names ignore nicknames and keep long names without exceeding legacy storage limits",()=>{
 assert.equal(profileName({first_name:"Zoe",last_name:"Stevens",display_name:"Nickname"}),"Zoe Stevens");
 assert.equal(profileName({full_name:"Legacy Person",display_name:"Alias"}),"Legacy Person");
 const fields=profileFields({firstName:"Zoe",lastName:"Stevens",displayName:"Alias"});
 assert.equal(fields.display_name,"Zoe Stevens");
 assert.throws(()=>profileFields({displayName:"Alias"}));
 assert.throws(()=>profileFields({firstName:"Zoe",lastName:""}));
 assert.equal(profileFields({firstName:"A".repeat(50),lastName:"B".repeat(40)}).display_name.length,80);
});

test("event screens resolve current profile names and avatars without retaining old aliases",async()=>{
 const {createEvent,snapshot}=await import("../lib/engine");
 const {resultPeople,applyParticipantNames}=await import("../supabase/functions/bourbon-api/photos");
 const event=createEvent("host","Names",2);
 event.participants=[{id:"seat1",accountId:"profile1",name:"Old Alias",email:"one@example.com"},{id:"seat2",accountId:"profile2",name:"Other Alias",email:"two@example.com"}];
 const records=[{id:"profile1",full_name:"Jeff Stevens",avatar_path:null},{id:"profile2",first_name:"Jeff",last_name:"Barth",avatar_path:null}];
 const db={from:()=>({select:()=>({in:()=>({eq:async()=>({data:records})})})})};
 const view=snapshot(event,{id:"host",email:"host@example.com"});
 const people=await resultPeople(db as never,event,view);
 assert.equal(people.seat1.name,"Jeff S.");assert.equal(people.seat2.name,"Jeff B.");
 assert.equal(people.seat1.fullName,"Jeff Stevens");assert.equal(people.seat1.avatarUrl,null);
 applyParticipantNames(view,event,people);
 assert.deepEqual(view.participants.map(p=>p.name),["Jeff S.","Jeff B."]);
 assert.equal(event.participants[0].name,"Old Alias");
});
