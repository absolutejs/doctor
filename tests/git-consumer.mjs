import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--git",
  {
    "@absolutejs/git": process.env.GIT_SPEC ?? "0.33.3",
    "@absolutejs/health": "0.7.0",
  },
  ({ root, run }) => {
    writeFileSync(
      join(root, "git.mjs"),
      `
import assert from "node:assert/strict";
import {parseGitRevision,assertGitRevisionAuthorized} from "@absolutejs/git";
import {gitHubChecksVerdict} from "@absolutejs/git/github-app";
import {createGitHubAppUserClient} from "@absolutejs/git/github-app-user";
import {createGitLabUserClient} from "@absolutejs/git/gitlab-user";
import {createBitbucketUserClient} from "@absolutejs/git/bitbucket-user";
import {createAzureDevOpsUserClient} from "@absolutejs/git/azure-devops-user";
import {createGiteaUserClient} from "@absolutejs/git/gitea-user";
const repo={provider:"github",fullName:"team/example",webUrl:"https://github.com/team/example",cloneUrl:"https://github.com/team/example.git"};
const revision=parseGitRevision({repository:repo,ref:"refs/heads/main",commitSha:"a".repeat(40)});
assert.equal(assertGitRevisionAuthorized({repository:repo,allowedRefs:[revision.ref]},revision),revision);
assert.throws(()=>assertGitRevisionAuthorized({repository:repo,allowedRefs:["refs/heads/other"]},revision));
assert.equal(gitHubChecksVerdict([{appId:2,status:"completed",conclusion:"failure",name:"unit"}]).state,"failed");
const account={ownerRef:"fixture",connectorProvider:"github",bindingId:"one",grantId:"grant",externalAccountId:"personal"};
let current=account,leases=0,requests=0,bindings=[];
const credentials={mode:"synthetic",resolveCredential:async()=>current,listBindings:async()=>bindings,reportFailure:async()=>{},getAccessToken:async()=>{leases++;return {accessToken:"fixture",grantedScopes:[]}}};
const client=createGitHubAppUserClient({credentials,fetch:async(url,init)=>{
 requests++;
 assert.equal(init.redirect,"error");
 assert.equal(new Headers(init.headers).get("authorization"),"Bearer fixture");
 if(String(url).includes("/user/installations?"))return Response.json({installations:[{id:11,account:{id:1,login:"team"},html_url:"https://github.com/settings/installations/11",repository_selection:"selected"}]});
 assert.ok(String(url).includes("/installations/11/repositories?"));
 return Response.json({repositories:[{clone_url:repo.cloneUrl,default_branch:"main",full_name:repo.fullName,html_url:repo.webUrl,id:23,private:true}]});
}});
const selected=await client.getRepository("fixture",{installationId:11,repositoryId:23});
assert.equal(selected.linkedAccountId,"personal");
assert.equal(leases,2);
await assert.rejects(client.createRepository("fixture",{externalAccountId:"other",installationId:11,name:"example",private:true}));
bindings=[{connectorProvider:"github",id:"other",externalAccountId:"personal"}];
await assert.rejects(client.listRepositories("fixture"));
for(const [connectorProvider,create] of [["gitlab",createGitLabUserClient],["bitbucket",createBitbucketUserClient],["azure-devops",createAzureDevOpsUserClient],["gitea",createGiteaUserClient]]){
 bindings=[{connectorProvider,id:"one",externalAccountId:"personal"}];
 for(const key of ["ownerRef","externalAccountId","connectorProvider"]){
  current={...account,connectorProvider,[key]:"other"};
  const user=create({credentials,fetch:async()=>{requests++;throw new Error("unexpected transport")}});
  await assert.rejects(user.listRepositories("fixture"));
 }
}
assert.equal(leases,2);
assert.equal(requests,2);
`,
    );
    run(root, ["git.mjs"]);
  },
);
console.log(
  "Git revision policy, check verdict, GitHub lookup and linked identities passed",
);
