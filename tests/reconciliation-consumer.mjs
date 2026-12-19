import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withConsumer } from "./consumer.mjs";
withConsumer(
  "--commerce-nmi",
  {
    "@absolutejs/commerce": process.env.COMMERCE_SPEC ?? "0.40.1-beta.82",
    "@absolutejs/commerce-nmi": process.env.NMI_SPEC ?? "0.1.0-beta.3",
    "@absolutejs/commerce-stripe": process.env.STRIPE_SPEC ?? "0.25.1-beta.26",
    "drizzle-orm": "1.0.0-rc.6",
    stripe: "22.3.2",
    "@stripe/stripe-js": "10.5.1",
  },
  ({ root, check, run }) => {
    writeFileSync(
      join(root, "renewal.ts"),
      `import {createStripePayment} from "@absolutejs/commerce-stripe"
import type {Stripe} from "@stripe/stripe-js"
import {mountMembershipCard} from "@absolutejs/commerce-stripe/element"
import type {MembershipSelfServiceProvider,MembershipPlanProvider,MembershipServices,RenewalProvider} from "@absolutejs/commerce/drizzle"
declare const browser:Stripe
mountMembershipCard({stripe:browser,container:document.body,setup:{actionId:"example",clientSecret:"local"},returnUrl:"/billing",finish:async()=>{}})
const stripe: MembershipSelfServiceProvider & MembershipPlanProvider & MembershipServices & RenewalProvider = createStripePayment({secretKey:"local",webhookSecret:"local"})
`,
    );
    const contract = Bun.spawnSync(
      [
        process.execPath,
        import.meta.resolveSync("typescript/bin/tsc"),
        "--noEmit",
        "--strict",
        "--skipLibCheck",
        "--target",
        "esnext",
        "--module",
        "esnext",
        "--moduleResolution",
        "bundler",
        "renewal.ts",
      ],
      { cwd: root },
    );
    assert.equal(
      contract.exitCode,
      0,
      contract.stdout.toString() + contract.stderr.toString(),
    );
    const imports = `import {createNmiPayment as gateway,verifyNmiSignature as verify} from "@absolutejs/commerce-nmi"
import {bindMembership,auditMemberships,createStorefrontAftercareEvidenceService,createStorefrontAftercareService,ensureLoyalty,redeemLoyalty,resolveLoyaltyReview,spendLoyaltyPoints,auditLoyalty,redeemGiftCard,assignGiftCard,auditGiftCards,createStorefrontOrderService,createStorefrontPaymentService as payments,createStorefrontPaymentReconciliation as review} from "@absolutejs/commerce/drizzle"
import {createStripePayment} from "@absolutejs/commerce-stripe"
`;
    const bad =
      imports +
      `
const nmi=gateway({profile:{gatewayBase:"http://PRIVATE_MARKER",features:["sale"]},apiKey:"PRIVATE_MARKER"})
nmi.readSettlement("id")
nmi.chargeNewCard({amountCents:1.5,cardNumber:"PRIVATE_MARKER",customerVaultId:"id"})
nmi.refundTransaction({transactionId:"..",amountCents:0})
nmi.voidTransaction("id")
verify(JSON.stringify(body),signature,"PRIVATE_MARKER")
const care=createStorefrontAftercareService({db,enabled:true,notify})
care.openCustomerCase({ownerKey:"a",checkoutIntentId:"b",accessToken:"PRIVATE_MARKER",subject:"a",reason:"b",idempotencyKey:key,kind:"return",lines:[{lineIndex:0,quantity:0}]})
care.inspectReturn({ownerKey:"a",caseId:"b",operatorId:"ops",lines:[{lineIndex:0,restock:"no"}]})
care.completeExchange({ownerKey:"a",caseId:"b",operatorId:"ops",replacementReference:"ref",paymentId:"PRIVATE_MARKER"})
care.reviewDispute({ownerKey:"a",caseId:"PRIVATE_MARKER",operatorId:"ops",expectedAmountCents:200,expectedStatus:"won",netLossCents:1})
bindMembership(db,{ownerKey:"a",customerId:"PRIVATE_MARKER",graceMs:-1})
auditMemberships(db,{ownerKey:"a",limit:55})
care.auditDisputes({ownerKey:"shop",limit:51})
const proof=createStorefrontAftercareEvidenceService({db,inspectAttachment,removeAttachment,submitEvidence,deadlineWindowMs:0})
proof.queueEvidence({ownerKey:"a",caseId:"PRIVATE_MARKER",evidence:{},attachmentIds:[],submit:true,idempotencyKey:key})
care.auditReturns({ownerKey:"a",limit:51})
ensureLoyalty(db,{ownerKey:"a",currency:"USD",customerId:"PRIVATE_MARKER",referralCode:"ABC",referredBy:"abc"})
redeemLoyalty(db,{ownerKey:"a",currency:"USD",customerId:"PRIVATE_MARKER",points:-1,creditCents:5})
resolveLoyaltyReview(db,{resolution:"auto"})
spendLoyaltyPoints(db,"PRIVATE_MARKER",5)
auditLoyalty(db,{ownerKey:"a",limit:51})
redeemGiftCard(db,"PRIVATE_MARKER",200)
assignGiftCard(db,{code:"PRIVATE_MARKER",ownerKey:"shop",currency:"usd",expectedBalanceCents:5})
auditGiftCards(db,{ownerKey:"shop",limit:51})
const orders=createStorefrontOrderService({db,actionsEnabled:true,refundPayment:refund})
orders.requestRefund({amountCents:0})
const worker=payments({db,enabled:true,paymentFor:load,credentialAvailable:auth,inventoryHoldMs:86400001})
const line={listingId:"listing",variantId:"PRIVATE_MARKER",quantity:2}
worker.checkout({giftCard:{code:"PRIVATE_MARKER",limitCents:0},discountCode:"PRIVATE_MARKER",couponId:"PRIVATE_MARKER",ownerKey:"a",installationId:"a",orderAccessToken:token,lines:[line,line],storefront:{catalog:{ownerKey:"a"},listings:[{listing:{id:"listing"},variants:[{id:"PRIVATE_MARKER",inventoryPolicy:"deny",inventoryQuantity:3}]}]},successUrl:ok,cancelUrl:cancel,idempotencyKey:key})
const audit=review({db,readerFor:load})
audit.audit({ownerKey:"shop",installationId:"i",limit:51})
audit.recover({ownerKey:"shop",installationId:"i",checkoutIntentId:"order"})
const stripe=createStripePayment(config)
stripe.readDispute("PRIVATE_MARKER")
stripe.readSettlement("")
`;
    const rows = check(
      bad,
      ["--commerce-nmi", "--commerce", "--commerce-stripe", "--production"],
      1,
    );
    for (const [name, part] of [
      ["createStorefrontAftercareService.openCustomerCase", "quantity"],
      ["createStorefrontAftercareService.inspectReturn", "restock"],
      [
        "createStorefrontAftercareService.completeExchange",
        "readExchangePayment",
      ],
      ["createStorefrontAftercareService.auditReturns", "50"],
      ["bindMembership", "planId"],
      ["auditMemberships", "50"],
      ["createStorefrontAftercareService.reviewDispute", "readDispute"],
      ["createStorefrontAftercareService.reviewDispute", "netLossCents"],
      ["createStorefrontAftercareService.auditDisputes", "50"],
      ["createStripePayment.readDispute", "dispute ID"],
      ["createStorefrontAftercareEvidenceService", "deadlineWindowMs"],
      [
        "createStorefrontAftercareEvidenceService.queueEvidence",
        "Enable evidence",
      ],
      ["ensureLoyalty", "self-referral"],
      ["redeemLoyalty", "points"],
      ["spendLoyaltyPoints", "legacy"],
      ["resolveLoyaltyReview", "waive"],
      ["auditLoyalty", "50"],
      ["redeemGiftCard", "scoped options"],
      ["assignGiftCard", "uppercase"],
      ["auditGiftCards", "50"],
      ["createStorefrontOrderService.requestRefund", "amountCents"],
      ["createStorefrontPaymentService.checkout", "giftCard.limitCents"],
      ["createStorefrontPaymentService", "inventoryHoldMs"],
      ["createStorefrontPaymentService.checkout", "Combined cart quantity"],
      ["createStorefrontPaymentService.checkout", "one discountCode"],
      ["createNmiPayment", "HTTPS"],
      ["createNmiPayment.readSettlement", "queryKey"],
      ["createNmiPayment.chargeNewCard", "amountCents"],
      ["createNmiPayment.refundTransaction", "amountCents"],
      ["createNmiPayment.voidTransaction", "void"],
      ["verifyNmiSignature", "raw"],
      ["createStorefrontPaymentReconciliation.audit", "50"],
      ["createStorefrontPaymentReconciliation.recover", "allowRecovery"],
      ["createStripePayment.readSettlement", "session"],
    ]) {
      assert(
        rows.some(
          (c) =>
            c.source?.api === name &&
            c.status === "fail" &&
            c.detail.includes(part),
        ),
        name +
          JSON.stringify(
            rows
              .filter((c) => c.source)
              .map((c) => [c.source.api, c.status, c.detail]),
          ),
      );
    }
    assert(
      !check(bad, ["--commerce-nmi", "--metadata-only"]).some((c) => c.source),
    );
    const good = check(
      imports +
        `
const merchant={gatewayBase:"https://shop.example",features:["query"]}
const nmi=gateway({profile:merchant,queryKey:"PRIVATE_MARKER"})
nmi.readSettlement("42")
verify(raw,signature,secret)
`,
    );
    assert(
      good.some(
        (c) =>
          c.source?.api === "createNmiPayment.readSettlement" &&
          c.status === "ok",
      ),
    );
    const evidence = (change, status) => {
      writeFileSync(
        join(root, "page.json"),
        JSON.stringify({
          contract: 1,
          package: "@absolutejs/commerce",
          kind: "checkout-reconciliation",
          observedAt: Date.now(),
          counts: { matched: 1 },
          complete: true,
          ...change,
        }),
      );
      const result = check(
        "",
        ["--commerce", "--evidence", "page.json"],
        status === "fail" ? 1 : 0,
      );
      if (change.counts?.discount_review)
        assert(JSON.stringify(result).includes("expectedDiscountOrderId"));
      assert.equal(
        result.find((c) => c.id.endsWith("/evidence/checkout-reconciliation"))
          ?.status,
        status,
        JSON.stringify(result),
      );
    };
    for (const stalled of [true, false]) {
      writeFileSync(
        join(root, "worker.json"),
        JSON.stringify({
          package: "@absolutejs/commerce",
          contract: 1,
          kind: "renewal-worker",
          observedAt: Date.now(),
          stalled,
          incomplete: false,
          overdue: 0,
          reviews: 0,
          windows: 0,
          expired: 0,
        }),
      );
      const result = check(
        "",
        ["--commerce", "--evidence", "worker.json"],
        stalled ? 1 : 0,
      );
      assert.equal(
        result.find((c) => c.id.endsWith("/evidence/renewal-worker"))?.status,
        stalled ? "fail" : "ok",
      );
    }
    for (const kind of [
      "membership-reconciliation",
      "dispute-reconciliation",
      "return-reconciliation",
      "loyalty-reconciliation",
      "gift-card-reconciliation",
    ]) {
      const cardEvidence = (change, status) => {
        writeFileSync(
          join(root, "page.json"),
          JSON.stringify({
            contract: 1,
            package: "@absolutejs/commerce",
            kind,
            observedAt: Date.now(),
            matched: 1,
            conflicts: 0,
            complete: true,
            ...change,
          }),
        );
        const rows = check(
          "",
          ["--commerce", "--evidence", "page.json"],
          status === "fail" ? 1 : 0,
        );
        assert.equal(
          rows.find((c) => c.id.endsWith("/evidence/" + kind))?.status,
          status,
          JSON.stringify(rows),
        );
        assert(!JSON.stringify(rows).includes("PRIVATE_MARKER"));
      };
      cardEvidence({}, "ok");
      cardEvidence({ matched: 0 }, "warn");
      cardEvidence({ complete: false }, "warn");
      for (const data of [
        { conflicts: 1 },
        { matched: 51 },
        { observedAt: 0 },
        { code: "PRIVATE_MARKER" },
      ])
        cardEvidence(data, "fail");
    }
    evidence({}, "ok");
    for (const key of [
      "stalled",
      "missing_order",
      "unpaid_order",
      "missing_job",
      "gift_card_review",
      "inventory_review",
      "discount_review",
      "duplicate_risk",
      "reversed",
      "unavailable",
      "conflict",
    ])
      evidence({ counts: { [key]: 1 } }, "fail");
    for (const counts of [{ pending: 1 }, { failed: 1 }, {}])
      evidence({ counts }, "warn");
    evidence({ complete: false }, "warn");
    for (const change of [
      { observedAt: 0 },
      { transaction: "PRIVATE_MARKER" },
      { counts: { PRIVATE_MARKER: 1 } },
      { counts: { matched: 0 } },
      { counts: { matched: 51 } },
      { counts: { matched: 1.5 } },
      { counts: [] },
      { package: "@absolutejs/commerce-nmi" },
    ])
      evidence(change, "fail");
    run(root, [
      "-e",
      `
import assert from "node:assert/strict"
import {createNmiPayment,fortPointProfile} from "@absolutejs/commerce-nmi"
import {createStorefrontPaymentReconciliation,previewMembershipChange,confirmMembershipChange,reviewMembershipChange,enrollMembershipRenewals,processMembershipRenewal,runMembershipRenewals,runRenewalSweep,auditRenewalWorker,createMembershipRenewalWorker,createMembershipSelfService,getMembershipUpgradeApproval,authorizeMembershipUpgrade} from "@absolutejs/commerce/drizzle"
for (const fn of [previewMembershipChange,confirmMembershipChange,reviewMembershipChange,enrollMembershipRenewals,processMembershipRenewal,runMembershipRenewals,runRenewalSweep,auditRenewalWorker,createMembershipRenewalWorker,createMembershipSelfService,getMembershipUpgradeApproval,authorizeMembershipUpgrade]) assert.equal(typeof fn,"function")
import {createStripePayment} from "@absolutejs/commerce-stripe"
import Stripe from "stripe"
const product=(id,amount)=>({
 id,quantity:1,current_period_start:100,current_period_end:200,
 price:{id:"price_"+id,unit_amount:amount,currency:"usd",billing_scheme:"per_unit",recurring:{usage_type:"licensed",interval:"month",interval_count:1}}
})
const storage=product("si_storage",200), membership=product("si_member",500)
const entry=(i,discount)=>({
 amount:i.price.unit_amount,quantity:1,currency:"usd",period:{start:100,end:200},
 discount_amounts:discount?[{amount:discount}]:[],
 parent:{subscription_item_details:{subscription:"sub_example",subscription_item:i.id,proration:false}},
 pricing:{price_details:{price:i.price.id}}
})
const sub={id:"sub_example",customer:"cus_private",status:"active",items:{has_more:false,data:[storage,membership]},
 latest_invoice:{id:"in_private",customer:"cus_private",currency:"usd",status:"paid",total:200,amount_due:200,amount_paid:200,amount_remaining:0,
 parent:{subscription_details:{subscription:"sub_example"}},lines:{has_more:false,data:[entry(membership,500),entry(storage,0)]}}}
const planAdapter=createStripePayment({secretKey:"local",webhookSecret:"local",
 membershipItems:()=>({membershipItemId:membership.id,addOns:[{name:"storage",itemId:storage.id,priceId:storage.price.id,quantity:1}]}),
 httpClient:Stripe.createFetchHttpClient(async()=>Response.json(sub))})
const proof=await planAdapter.readSubscription(sub.id)
assert.equal(proof.status,"discounted")
assert.equal(proof.renewal.membershipAmount,0)
assert.equal(proof.renewal.amount,200)
storage.quantity=2
await assert.rejects(()=>planAdapter.readSubscription(sub.id))
for (const fn of [planAdapter.previewPlanChange,planAdapter.submitPlanChange,planAdapter.inspectPlanChange,planAdapter.armRenewals,planAdapter.restoreRenewals,planAdapter.inspectRenewal,planAdapter.advanceRenewal,planAdapter.startMembershipCard,planAdapter.verifyMembershipCard,planAdapter.applyMembershipCard,planAdapter.changeMembershipCancellation,planAdapter.inspectMembershipCancellation]) assert.equal(typeof fn,"function")
assert.equal(typeof createStorefrontPaymentReconciliation,"function")
assert.equal(typeof createStripePayment({secretKey:"local",webhookSecret:"local"}).readDispute,"function")
assert.equal(typeof createStripePayment({secretKey:"local",webhookSecret:"local"}).readSettlement,"function")
const read=createNmiPayment({profile:fortPointProfile,queryKey:"fixture",fetchImpl:async()=>new Response("<nm_response><transaction><transaction_id>42</transaction_id><order_id>order</order_id><transaction_type>cc</transaction_type><condition>complete</condition><currency>USD</currency><action><action_type>sale</action_type><amount>10.00</amount><success>1</success></action><action><action_type>settle</action_type><amount>10.00</amount><success>1</success></action></transaction></nm_response>")})
const result=await read.readSettlement("42")
assert.equal(result.state,"paid")
assert.equal(result.amountCents,1000)
`,
    ]);
  },
);
console.log(
  "Published checkout reconciliation, NMI and redacted evidence passed",
);
