import test from "node:test";
import assert from "node:assert/strict";
import { comparisonRank } from "../lib/round-comparison";
test("ranking rounds show the submitted preference rank even when profile scores change score order",()=>{
 const entries={1:{rank:1,score:80},2:{rank:2,score:85}};
 assert.equal(comparisonRank(entries[1],entries,false),1);
 assert.equal(comparisonRank(entries[2],entries,false),2);
});
test("opening comparisons derive score order with shared first places, without inventing preference ranks",()=>{
 const entries={1:{rank:0,score:95,anotherRound:true},2:{rank:0,score:95,anotherRound:true},3:{rank:0,score:12,anotherRound:false}};
 assert.equal(comparisonRank(entries[1],entries,true),1);
 assert.equal(comparisonRank(entries[2],entries,true),1);
 assert.equal(comparisonRank(entries[3],entries,true),3);
});
