---
comment_id: ontology-knowledge-graphs
discussion_prompt: "How do you manage conflicting business definitions across domains?"
date: 2026-12-31
slug: "ontology-knowledge-graphs"
draft: false
title: "Your AI Agent Can Write SQL. But Does It Understand Your Business?"
summary: "An order with five items, three sellers and four shipments shows how relationships, policies and business context change an AI agent’s answer."
description: "An order with five items, three sellers and four shipments shows how relationships, policies and business context change an AI agent’s answer."
tags: ["Ontology", "Knowledge Graphs", "Text-to-SQL", "Supply chain", "AI agents"]
---

Ask an AI agent which warehouse dispatched an external SSD. Give it the right tables and it can follow the shipment back to Bengaluru.

Now ask whether the customer can return it.

The customer opened the packaging. The SSD arrived damaged. Eight days have passed since delivery. The first policy the agent finds gives customers seven days.

Would you trust the agent to say no?

This is where I want to start the discussion about ontologies and knowledge graphs. How much can we solve by describing our data better? When do we need to describe the relationships between records, documents, rules and people as well?

## When correct SQL gives the wrong answer

> What was our total revenue?

Before looking at any architecture, let’s look at three small tables. The records and policies in this article are fictional.

{{< example-tables >}}

### Customers

| Customer ID | Name | Status |
|---|---|---|
| C01 | Arjun | Active |
| C02 | Rahul | Active |
| C03 | John | Inactive |

<!-- next-table -->

### Orders

| Order ID | Amount | Status |
|---|---:|---|
| O01 | ₹10,000 | Delivered |
| O02 | ₹5,000 | Cancelled |
| O03 | ₹8,000 | Delivered |

<!-- next-table -->

### Payments

| Payment ID | Order ID | Amount | Status |
|---|---|---:|---|
| P01 | O01 | ₹10,000 | Success |
| P02 | O03 | ₹8,000 | Pending |

{{< /example-tables >}}

How much did you arrive at?

~~~sql
SELECT SUM(amount) FROM orders;
~~~

**₹23,000.** We counted every order, including the cancellation.

~~~sql
SELECT SUM(amount) FROM orders
WHERE status = 'Delivered';
~~~

**₹18,000.** We counted the value of goods delivered. One payment is still pending.

~~~sql
SELECT SUM(amount) FROM payments
WHERE status = 'Success';
~~~

**₹10,000.** We counted the money successfully collected.

Each query runs. Each number answers a different question. The organisation still needs to tell the agent what it means by revenue. These rows alone cannot establish the recognised revenue figure.

### Would better metadata solve this?

Suppose finance confirms that the question is about gross cash collected. We can record that definition alongside the table.

~~~yaml
metric: gross_cash_collected
description: Money received through successful payments before refunds
table: payments
grain: one row per payment_id
aggregation: SUM(amount)
filter: status = 'Success'
currency: INR
~~~

This small definition tells the agent where to look, which rows qualify and what to count. If we expose the same logic as a governed metric, applications can reuse the calculation directly.

For this question, I’m happy to stop here. Introducing an ontology would still leave someone responsible for deciding what the metric means.

### Four questions I’d ask of the same agent

| Question | What the agent has to work out |
|---|---|
| What was our revenue? | **Definition.** Which measure did I mean? |
| Which warehouse dispatched my SSD? | **Relationship.** Which package contained that particular item? |
| Can I return it after eight days? | **Decision.** Which rule applies, and what evidence does it require? |
| What’s happening at Bengaluru Warehouse? | **Context.** Who’s asking, and what were we discussing? |

We’ve settled the first question by agreeing on a measure. For the second, we know exactly what “dispatched” means. The trouble starts when we look up the order and find four packages.

## Why graphs when SQL already has joins?

Imagine placing a single order on a marketplace. The app gives you one order number. Over the next few days you receive four packages. One is delayed. One product arrives damaged.

When you contact support, you say “my order”. The seller, warehouse, delivery partner and finance team each see a different part of it.

The following marketplace example has its own IDs and amounts. We’ll stay with this order for the rest of the article.

### The data behind one order

{{< example-tables >}}

| Customer ID | Name |
|---|---|
| C101 | Arjun |
| C102 | Rahul |
| C103 | John |

<!-- next-table -->

| Order ID | Order value |
|---|---:|
| O1001 | ₹50,000 |
| O1002 | ₹12,000 |
| O1003 | ₹25,000 |

{{< /example-tables >}}

Arjun placed **O1001** on 1 October 2026. Here are its five order lines, with the product names from the catalogue.

| Item | Product ID | Product | Seller | Amount |
|---|---|---|---|---:|
| I01 | P101 | Monitor | S01 | ₹12,000 |
| I02 | P102 | Mechanical Keyboard | S02 | ₹8,000 |
| I03 | P103 | Graphics Tablet | S01 | ₹15,000 |
| I04 | P104 | Headphones | S03 | ₹9,000 |
| I05 | P105 | External SSD | S02 | ₹6,000 |

The five lines add up to ₹50,000. The product ID identifies what was sold. The item ID identifies the line in this particular purchase. If another customer buys the same SSD, the product can be the same while the item and shipment differ.

{{< example-tables >}}

| Seller ID | Seller | Items in O1001 |
|---|---|---|
| S01 | TechNova Electronics | I01, I03 |
| S02 | Digital Square | I02, I05 |
| S03 | SmartKart | I04 |

<!-- next-table -->

| Warehouse ID | City | Shipments for O1001 |
|---|---|---|
| WH01 | Hyderabad | SH01, SH03 |
| WH02 | Bengaluru | SH02, SH04 |
| WH03 | Chennai | None |

{{< /example-tables >}}

The delivery partner directory includes DP01, Swift Express, and DP02, Rapid Logistics. A warehouse tells us where the package was dispatched. To identify the carrier we have to look up the shipment’s partner ID.

{{< example-tables >}}

### Shipments

| Shipment | Order | Warehouse | Status |
|---|---|---|---|
| SH01 | O1001 | WH01 | Delivered |
| SH02 | O1001 | WH02 | Delivered |
| SH03 | O1001 | WH01 | Delayed |
| SH04 | O1001 | WH02 | Delivered |

<!-- next-table -->

### Shipment items

| Shipment ID | Item ID |
|---|---|
| SH01 | I01 |
| SH01 | I03 |
| SH02 | I02 |
| SH03 | I04 |
| SH04 | I05 |

{{< /example-tables >}}

Which product is delayed? We can’t answer that from the shipments table alone. All four rows have the same order number.

SH03 contains the headphones. The SSD travelled in SH04. The keyboard came from the same seller and the same city, but in a different shipment. That’s why even a correct seller and warehouse match can still lead to the wrong delivery event.

### Returns and refunds

The completed history of the SSD contains two more records.

{{< example-tables >}}

| Return ID | Item ID | Reason |
|---|---|---|
| R01 | I05 | Damaged product |

<!-- next-table -->

| Refund ID | Return ID | Amount | Status |
|---|---|---:|---|
| RF01 | R01 | ₹6,000 | Success |

{{< /example-tables >}}

We can use this history to trace a completed refund. Later, we’ll go back to the day Arjun first asked for a return. At that point the agent would not yet have the refund outcome.

### How are these tables connected?

![Figure 2.1. Customers place orders, orders contain items, and shipment items connect each line to its shipment. Returns lead to refunds.](images/2-1.svg)

**Figure 2.1 · The relational view.** Start with the order and follow the two branches for items and shipments. They meet at Shipment Items. A separate payment branch lets finance reconcile the refund.

![Detailed entity relationship diagram with primary keys and foreign keys across the marketplace tables.](images/2-1-schema.svg)

**The schema in detail.** The shipment item uses a pair of identifiers. This is the table that lets an engineer connect a returned line to the package that contained it. [Open the full-size schema](images/2-1-schema.svg).

### The same order as a graph

![Figure 2.2. C101 places O1001. Its five items connect to three sellers, four shipments and two warehouses. Item I05 leads to return R01 and refund RF01.](images/2-2.svg)

**Figure 2.2 · The connected view of O1001.** [Open the original diagram at full size](images/2-2.svg). Read the right-hand branch from I05. It connects to S02, SH04 and R01. Follow SH04 to WH02, or follow R01 to RF01.

Figure 2.1 describes how records *can* be related. Figure 2.2 shows how the records for *one particular order* are related. A relational database can produce both views.

### The same data, different people

![Customer support, finance, warehouse, seller management and supply chain teams ask different questions of the same data.](images/2-personas.svg)

| Person asking | Question | Where the answer starts |
|---|---|---|
| Customer support | Which product is still delayed? | Shipment status and item |
| Finance | Did the customer receive ₹6,000? | Refund and payment records |
| Warehouse manager | What did we dispatch from Bengaluru? | WH02 and its shipments |
| Seller manager | Which seller supplied the damaged SSD? | Returned item and seller |
| Supply chain analyst | Do returns cluster around a seller, product or warehouse? | Many orders and the relationships between them |

A finance view can show one row per refund. An operations view can show one row per shipment. Both are useful. Joining them on order ID alone would repeat the same refund across four shipments. A person who only sees the final total might never notice.

### Follow the return back to the warehouse

> Which seller supplied the returned product, and which warehouse dispatched it?

![Return to order item, branching to seller and through shipment items to the warehouse.](images/2-path.svg)

The path splits at the order item. One branch identifies the seller. The other identifies the shipment and its origin.

![The SQL join path uses item_id, shipment_id and warehouse_id.](images/2-sql.svg)

~~~sql
SELECT r.return_id, i.item_id, p.product_name,
       s.seller_name, sh.shipment_id, w.city
FROM returns AS r
JOIN order_items AS i ON i.item_id = r.item_id
JOIN products AS p ON p.product_id = i.product_id
JOIN sellers AS s ON s.seller_id = i.seller_id
JOIN shipment_items AS si ON si.item_id = i.item_id
JOIN shipments AS sh ON sh.shipment_id = si.shipment_id
JOIN warehouses AS w ON w.warehouse_id = sh.warehouse_id
WHERE r.return_id = 'R01';
~~~

![Traversal from return R01 through the SSD and SH04 to Bengaluru.](images/2-traversal.svg)

We can express the same question in Cypher. In Figure 2.2 the arrow points from the item to the return. We follow it backwards from R01.

~~~cypher
MATCH (r:Return {return_id: 'R01'})<-[:RETURNED_AS]-(i:OrderItem)
MATCH (i)-[:SOLD_BY]->(s:Seller)
MATCH (i)-[:SHIPPED_IN]->(sh:Shipment)-[:FROM]->(w:Warehouse)
RETURN r.return_id, i.item_id, s.seller_name, sh.shipment_id, w.city
~~~

Both paths identify **I05, Digital Square, SH04 and Bengaluru**. In the smaller traversal diagram, RETURN_OF names the reverse direction of RETURNED_AS.

### What changes in relationship discovery?

SQL makes the join conditions explicit. In the graph, the SHIPPED_IN link already represents the association captured by Shipment Items. Someone had to define that mapping, decide how quantities are handled and keep it current. The work moves to a different part of the system.

For a fixed question like “Where did the returned SSD ship from?”, I’d happily reuse a tested SQL view. Now imagine a quality analyst looking over my shoulder.

> “Bengaluru? Which other sellers ship electronics from there?”
>
> “Do their customers also report damage?”
>
> “Do the damaged shipments have a carrier in common?”
>
> “How does that carrier perform on shipments from Hyderabad?”

Watch what happens to Bengaluru. It starts as the answer, becomes the starting point for finding other sellers, then becomes one side of a comparison. By the last question we’ve left Arjun’s order behind.

If we’re building a report, we can agree on those joins in advance. During an investigation, each answer suggests the next join. With a graph we can follow a relationship in reverse, from the warehouse back to shipments, then branch out to their carriers. We’d still need carrier records and counts of **all** comparable deliveries to calculate damage rates. Our one order can suggest the investigation, but it can’t settle it.

A graph makes those paths convenient to express. SQL can follow them too, including through recursive queries. The actual cost depends on the data, indexes, execution plan and number of matches. A shorter query alone tells us very little about performance.

One more complication matters. If a line contains several units split across packages, the item ID might lead us to two shipments. We need a serial number, fulfilment record or another link tying the returned unit to its package. Neither representation can recover a fact we never captured.

## Connecting Systems Before Generative AI

### What happens behind the order screen?

A customer sees the order, tracking information, refund status and a support option in one place. Behind the screen, the information might belong to different teams with different release cycles and databases.

![Figure 3.1. A customer application reaches CRM, orders, payments, catalogue, sellers, warehousing, transport and returns through services.](images/3-1.svg)

**Figure 3.1 · The application view.** Order management knows what Arjun bought. The warehouse knows which package left Bengaluru. Transportation knows when it arrived. Finance knows whether the refund succeeded.

A developer building the tracking page chooses the APIs, connects their identifiers and decides which status to display. Much of the business understanding sits inside that code.

Now replace the tracking button with a text box. Arjun can ask something the screen designer didn’t explicitly anticipate.

> I opened the package and the external SSD is damaged. Can I return it?

![Figure 3.1.1. Order history, product category and delivery details meet return policies, inspection procedures and seller agreements.](images/3-1-1.svg)

**Figure 3.1.1 · The evidence behind the answer.** The delivery date comes from an event. The return window comes from a policy. A seller agreement may change which terms apply. The procedure for inspecting damage may live in a separate document system entirely.

### Who has to know the joins?

Remember how we tracked Arjun’s SSD back to Bengaluru? I had to know that Shipment Items sits between an order line and a shipment. Imagine every team building a tracking screen having to rediscover that detail. What if the service exposed a relationship called “shipments for this item” and took responsibility for resolving it?

Developers faced versions of this question long before anyone put an AI assistant on the order screen. Three familiar interfaces illustrate different parts of the answer. All three can work with relational data underneath.

### Facebook Graph API

![Figure 3.2. Arjun and Rahul connect through friendship, a post, an AI community and a conference.](images/3-2.svg)

Imagine Arjun creates a post. Rahul likes it. Both belong to an AI community that hosts a conference Arjun attends. Asking how Arjun and Rahul are connected now has several answers.

The [2010 introduction of Facebook’s Graph API](https://www.infoq.com/news/2010/04/facebook-graph-api/) illustrates how applications could navigate objects and connections through an API. Our diagram uses a fictional social network to explain the idea. The relation matters as much as the destination. Creating a post and liking it are different activities. The same distinction matters when we follow a link from an SSD to a company. Did that company sell it, manufacture it or deliver it?

### Microsoft Graph

![Figure 3.3. An employee connects to a manager, team, meetings, files and emails across workplace services.](images/3-3.svg)

An employee reports to a manager, belongs to a team, attends meetings and works on files. These resources can sit in different services. Microsoft [announced general availability of Microsoft Graph in 2015](https://devblogs.microsoft.com/microsoft365dev/connect-2015-office-extensibility-news/). Its [common endpoint](https://learn.microsoft.com/en-us/graph/overview) gives applications a way to work with connected resources subject to permissions.

Think of a developer starting with an employee and requesting their manager through the same interface. On our tracking screen, the equivalent convenience would be starting with an order line and requesting its shipments without having to know which logistics service owns each one.

### GraphQL

Facebook [developed GraphQL in 2012 and described it publicly in 2015](https://engineering.fb.com/2015/09/14/core-infra/graphql-a-data-query-language/). A client can ask for selected fields in a typed API. A retailer could expose a query like this.

~~~graphql
{
  order(id: "O1001") {
    items {
      product { name }
      seller { name }
      shipments { id warehouse { city } }
    }
  }
}
~~~

This is an illustrative schema. An API resolver might call a service, query a relational database or read a graph. The response shape alone doesn’t identify the storage technology.

| Term | Question it helps answer |
|---|---|
| Graph API | Which connected resources can an application access? |
| GraphQL | Which fields can the client request together? |
| Graph database | How are entities and relationships stored and queried? |
| Ontology | What does each entity or relationship mean in this domain? |

### Every API worked. When does the return window start?

Suppose the integration team has done everything right. Even the field names are unambiguous.

| Source | Event | Date |
|---|---|---|
| Order service | Arjun placed O1001 | 1 October |
| Carrier | Shipment SH04 reached Arjun | 4 October |
| Support | Arjun asked to return I05 | 12 October |

A developer subtracts the order date and gets **eleven days**. A colleague subtracts the delivery date and gets **eight**. Give them a ten-day window and they’ll give Arjun opposite answers.

Look again at the three records. Which one says when the clock starts?

None of them. That instruction lives in the return policy. We need to connect the words “from delivery” in the policy to the event for the package that contained the SSD. Someone made that choice when they wrote the original returns screen. How do we make it available to the next application that needs it?

## Teaching Machines What Data Means

### From links between pages to relationships between things

![Figure 4.1a. A product page links to pages for the seller, warehouse and return policy.](images/4-1a.svg)

A person looking at a product page can usually interpret a link to Digital Square. A bare link only gives software a destination. Is Digital Square the seller, manufacturer or service centre?

![Figure 4.1b. The SSD is sold by Digital Square, dispatched from Bengaluru and governed by a return policy.](images/4-1b.svg)

Add the relationship names and a machine can distinguish who sold an item from where it was dispatched. The Semantic Web pursued this idea through shared identifiers, statements and vocabularies. The W3C’s [2004 RDF and OWL announcement](https://www.w3.org/press-releases/2004/sws/) gives the historical context.

### One fact at a time

![Figure 4.2. Arjun’s order connects I05 to the SSD, seller, shipment, warehouse, damage reason and ₹6,000 refund.](images/4-2.svg)

[RDF](https://www.w3.org/TR/rdf11-concepts/) represents a statement as a subject, a predicate and an object. In “I05 was sold by Digital Square”, I05 is the subject, sold by is the predicate and Digital Square is the object.

Here are the connected facts in Turtle. The identifiers keep the product, order line and physical shipment separate.

~~~turtle
@prefix ex: <https://example.org/marketplace/> .

ex:C101 ex:placed ex:O1001 .
ex:O1001 ex:contains ex:I05 .
ex:I05 ex:representsProduct ex:P105 ;
       ex:soldBy ex:S02 ;
       ex:shippedIn ex:SH04 ;
       ex:returnedAs ex:R01 .
ex:S02 ex:name "Digital Square" .
ex:SH04 ex:dispatchedFrom ex:WH02 .
ex:WH02 a ex:Warehouse ; ex:city "Bengaluru" .
ex:R01 ex:resultedIn ex:RF01 .
ex:RF01 ex:amountINR 6000 .
~~~

### Taxonomy, ontology and knowledge graph

![Figure 4.3. Business participants, facilities and transactions are classified separately from their individual examples.](images/4-3.svg)

A seller is a kind of business participant. Digital Square is an individual seller. A warehouse is a kind of facility. The Bengaluru warehouse is an individual facility. Confusing a class with an instance would make every warehouse look like Bengaluru.

![A product taxonomy classifies an external SSD under storage devices and electronics.](images/4-taxonomy.svg)

**Taxonomy.** Where does an external SSD belong in the catalogue? Under storage devices, within electronics. That gives us a way to find candidate policies written for a broader category.

![An ontology defines the roles linking customer, order, item, seller, shipment, warehouse, return and refund.](images/4-ontology.svg)

**Ontology.** What relationships can an order item participate in? A seller sells it. A shipment contains it. A return may reference it. An ontology describes those types, relationships and any formal rules we choose to express.

![The knowledge graph instantiates those relationships with Arjun, O1001, I05, Digital Square, SH04, Bengaluru, R01 and RF01.](images/4-facts.svg)

**Knowledge graph.** What happened in this case? Arjun placed O1001. Digital Square sold I05. SH04 came from Bengaluru. The completed return led to RF01.

### What can a machine infer?

![Figure 4.4. The Bengaluru warehouse is a warehouse, a fulfilment facility and therefore a facility.](images/4-4.svg)

With [RDF Schema](https://www.w3.org/TR/rdf-schema/) we can add class relationships to the facts above.

~~~turtle
@prefix ex: <https://example.org/marketplace/> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

ex:Warehouse rdfs:subClassOf ex:FulfilmentFacility .
ex:FulfilmentFacility rdfs:subClassOf ex:Facility .
~~~

With the appropriate inference enabled, a query for facilities can include WH02. [OWL](https://www.w3.org/TR/owl2-primer/) can also express inverse properties. If returnedAs and returnOf are defined as inverses, we can reason from the return back to the item.

### Is this electronics? Can I return it?

Suppose our catalogue defines every external SSD as a storage device and every storage device in this hierarchy as an electronic product. We classify P105 as an external SSD. A reasoner can now include P105 when we ask for electronic products, even if nobody added that label directly. That’s **semantic inference**.

Now change just the date of Arjun’s request. On 12 October, eight days have passed since delivery. On 16 October, twelve days have passed. The SSD belongs to exactly the same class on both dates.

**Business-rule execution** is where that difference matters. Under our fictional ten-day exception for reported damage, the first request passes the time check and the second fails it. Even the first result leaves the photographs and inspection outstanding. We’ll come back to the wording of that policy in a moment.

### Query the connected facts

[SPARQL](https://www.w3.org/TR/sparql11-query/) lets us express the pattern we want to match.

~~~sparql
PREFIX ex: <https://example.org/marketplace/>
SELECT ?seller ?city WHERE {
  ?item ex:returnedAs ex:R01 ;
        ex:soldBy ?s ;
        ex:shippedIn ?shipment .
  ?s ex:name ?seller .
  ?shipment ex:dispatchedFrom ?warehouse .
  ?warehouse ex:city ?city .
}
~~~

The result is **Digital Square, Bengaluru**. We have now asked the same question in SQL, Cypher and SPARQL. The business meaning depends on how we mapped the relationships in each model.

### One SSD, nine concepts

| Concept | What it does in Arjun’s case |
|---|---|
| Taxonomy | Places external SSDs under storage devices and electronics. |
| Ontology | Defines what an order item is and how it relates to a seller and a shipment. |
| Knowledge graph | Records that Digital Square sold I05 and that I05 travelled in SH04. |
| RDF | Expresses a fact as a triple, such as `I05 shippedIn SH04`. |
| RDFS | Lets us declare that a warehouse is a kind of fulfilment facility. |
| OWL | Lets us declare that `returnedAs` and `returnOf` are inverse relationships. |
| SPARQL | Matches the path from R01 to the seller and dispatch city. |
| Semantic inference | Lets us find the SSD when we ask for electronic products. |
| Business rules | Apply the relevant return window to the delivery and request dates. |

## How Does an Enterprise Build Its Ontology?

Ask the warehouse team about an SSD and they’ll tell you when it left Bengaluru. Ask support and they’ll look up a return request. Ask finance and they’ll trace a payment. Ask an experienced operations lead and they might immediately ask whether the item was damaged on arrival.

Where does that last question live in the enterprise?

![Figure 5.1. Enterprise knowledge is distributed across structured records, documents, business logic and people.](images/5-1.svg)

**Figure 5.1 · Where knowledge lives.** [Open the full diagram](images/5-1.svg).

| Source | Example | What the agent needs |
|---|---|---|
| Transactional tables | Orders, items, shipments | What happened and when |
| Documents | SharePoint policies, seller agreements, Veeva Vault procedures | Which terms and procedures apply |
| Application logic | Service checks, stored procedures, rule engines | How a decision is evaluated and enforced |
| People | Support staff and domain experts | How to interpret exceptions and where to escalate |

A return window may be written in a policy, implemented in a service and explained to customers in a support script. If those disagree, retrieving all three texts gives the agent a conflict. Someone must establish which source governs the decision.

### Where would I start?

I’d put one question in front of support, logistics and the catalogue team. **Can Arjun request a return for this particular item today?** Then I’d ask each team to bring the record they would use to answer it.

1. **Name the things we need.** Support talks about an order. Logistics asks for a shipment. Between them sits the order item, the smallest unit we can trace in this example.
2. **Agree on the relationships.** An order contains items. An item can travel in more than one shipment. Ask what identifies the package when two units of the same product ship separately.
3. **Connect the first source.** Map the order system’s `item_id` to Order Item. Use the pair `item_id` and `shipment_id` in Shipment Items to populate the link to Shipment.
4. **Bring in the next source.** Ask the carrier which event confirms delivery to the customer. Match its shipment identifier to ours and keep the source of the timestamp. A scan at the local depot would start the clock too early.
5. **Attach the policy.** Ask support which clause covers damage, which products it covers and what the seller agreement can change. Keep a link to the approved wording.
6. **Walk through a real decision with the team.** For our fictional case, hide the eventual refund and replay 12 October. Can support trace the answer back to SH04 and the policy clause? What happens if we remove the delivery event?

That last test is worth doing before onboarding another source. If the agent silently falls back to the order date, we’ve found a gap in our model.

### Entity resolution across systems

![Figure 5.2. Warehouse WH02, logistics organisation ORG-205 and finance cost centre CC-2001 refer to related aspects of the Bengaluru operation.](images/5-2.svg)

| System | Identifier | Meaning |
|---|---|---|
| Warehouse | WH02 | Bengaluru dispatch facility |
| Logistics | ORG-205 | Logistics identifier for the operation |
| Finance | CC-2001 | Cost centre accounting for that operation |

A search for “Bengaluru” might retrieve all three. It might also retrieve another facility in the same city. An approved mapping records what each identifier represents and how the records relate.

This distinction matters in finance. A cost centre can account for several facilities. Treating the cost centre and a building as identical would assign the whole cost to one building. Keep the relationship explicit and retain its source and period of validity.

### Connecting transactions to policies

![Figure 5.3. Order items connect to product categories, seller agreements, policies, supporting evidence and potential refunds.](images/5-3.svg)

Starting from I05, follow the product to its category. Follow the seller to the agreement. Follow the shipment to the delivery event. Each path supplies a different input to the return decision.

The graph helps us find the relevant records. We still need a way to distinguish a general rule from a more specific exception, a current document from a superseded one, and a statement from evidence that it was satisfied.

![Figure 5.4. The electronics policy is an exception to the general policy. It requires photographic evidence and refers to a damage assessment procedure.](images/5-4.svg)

### The return policy in our example

These are illustrative company documents. SharePoint and Veeva Vault are the repositories in this scenario.

| Record | Where it fits |
|---|---|
| POL-GENERAL-032 | General return policy with a seven-day window |
| POL-ELEC-021 | Electronics Return Policy, version 2.1, effective 1 January 2026 |
| DOC-8821 | SharePoint document containing the electronics exception in §4.2 |
| SOP-DAMAGE-040 | Damage assessment procedure in Veeva Vault |
| Digital Square agreement | Check for a seller-specific restriction or permitted override |

The general rule allows seven days. Section 4.2 gives customers **ten days from delivery for damaged electronics**. Opening the packaging is permitted in this situation. Photographs are required, and the item must pass through physical inspection before the refund can be approved. In Arjun’s case, the applicable seller agreement adds no restriction.

A compact representation of the decision inputs could look like this.

~~~yaml
policy_id: POL-ELEC-021
version: "2.1"
effective_from: "2026-01-01"
exception_to: POL-GENERAL-032
applies_to:
  category: Electronics
  reason: Damaged product
window:
  starts_at: delivery
  days: 10
opened_packaging_permitted: true
evidence_required:
  - photographs
refund_requires:
  - physical_inspection
  - approval
source:
  repository: SharePoint
  document: DOC-8821
  section: "4.2"
procedure: SOP-DAMAGE-040
~~~

Why preserve the document reference if the rule is already structured? Because a support person needs to show the customer the relevant clause, and the policy owner needs a way to find the rule when the clause changes.

The system should check the version applicable to the transaction, the product and reason, the seller agreement, the evidence supplied and the caller’s authority. If a seller agreement conflicts with the general rule, the organisation’s precedence rules decide which governs. If that cannot be established, route the case for review.

### Does everything have to move into a graph database?

![A materialised knowledge graph is populated from SQL, enterprise APIs and documents through an integration process.](images/5-materialised.svg)

**Materialised graph.** Copy selected entities and relationships into a graph store. Support can traverse the same relationships repeatedly. The team has to keep changes in sync, including corrected mappings, withdrawn policies and revoked permissions.

![A virtual knowledge graph maps the agent’s request onto relational databases, the warehouse and enterprise API adapters.](images/5-virtual.svg)

**Virtual graph.** Describe the relationships and translate requests into queries against existing sources. The [W3C R2RML mapping language](https://www.w3.org/TR/r2rml/) illustrates how relational records can map to RDF. Live requests depend on source performance and availability.

![Figure 5.5. A hybrid design combines the enterprise graph, ontology and mappings with SQL, vector retrieval, APIs and rule evaluation.](images/5-5.svg)

**Hybrid graph.** Keep the stable connections between product categories, policies, sellers and document references in the graph. Read the latest shipment event from the operational system. Retrieve the relevant clause from the authorised document index. Ask the returns service to evaluate the rule.

For Arjun’s case, this lets us follow I05 to the correct policy while keeping the current delivery and refund status in the systems that own them.

### How would we bring that knowledge into an enterprise platform?

**Databricks Genie Ontology, now Unity Ontology.** Imagine the returns team has already written a query that selects the correct delivery event. The support team has documented why it matters. How would another agent discover that work? Databricks describes [Unity Ontology](https://www.databricks.com/blog/introducing-unity-ontology-open-governed-context-layer-enterprise-ai) as a way to share business context through Unity Catalog. In our marketplace, I’d start with a definition of “delivered” that points to the approved event, the query and the policy clause. I’d ask the returns team to validate that definition before other teams reuse it.

**Palantir Foundry Ontology.** Start with the record a support person has open. In the [Palantir Ontology](https://www.palantir.com/docs/foundry/ontologies/ontologies-overview), we can model object types, links and actions. I’d map I05 to an Order Item object and SH04 to a Shipment object. Following the [link between them](https://www.palantir.com/docs/foundry/object-link-types/link-types-overview) would expose the relevant delivery date. I’d model requesting a return and approving a refund as separate actions with different permissions.

These are two ways to approach the same design exercise. One starts with the knowledge a team wants to share. The other starts with the object a person is working on and the actions available to them. Neither example assumes that the platform requires the RDF triples we used to describe Arjun’s order.

![Figure 5.6. Supply chain data, operational constraints and qualitative knowledge feed an ontology, model and optimisation workflow with human feedback.](images/5-6.svg)

**NVIDIA and Palantir.** [NVIDIA’s supply chain example](https://nvidianews.nvidia.com/news/nvidia-and-palantir-bring-sovereign-intelligence-to-critical-supply-chains) describes bringing Nemotron models into Palantir’s platforms with the Ontology supplying operational context. [NVIDIA cuOpt](https://blogs.nvidia.com/blog/cuopt-ai-software-supply-chain/) illustrates the separate optimisation task of choosing among feasible routes or schedules. Figure 5.6 is a conceptual view of those roles. It is not a specification of a customer deployment.

The relevant distinction for architects is who owns each step. A model can interpret a request. The ontology can connect it to operational entities. A solver can evaluate constraints. A service or authorised person decides whether an action proceeds.

We’ve now done the work of connecting an order line to a shipment, a policy and a decision. If we give an agent access to those connections, what changes in the answer Arjun receives?

## How Ontology Changes the Way AI Agents Work

Return to **12 October 2026**, before the refund was processed. Arjun contacts customer support.

> I ordered an external SSD. I opened the package and found it damaged. It’s been eight days since delivery. Can I still return it?

Here’s the evidence available at that point.

| Field | Value |
|---|---|
| Customer and order | Arjun, C101, O1001 |
| Item and product | I05, P105, External SSD |
| Category and value | Electronics, ₹6,000 |
| Seller | S02, Digital Square |
| Shipment and origin | SH04, WH02, Bengaluru |
| Ordered | 1 October 2026 |
| Delivered | 4 October 2026 |
| Return requested | 12 October 2026 |
| Reported condition | Damaged, packaging opened |
| Evidence | Photographs pending |

Eleven days have passed since the order. Eight days have passed since delivery. That three-day difference determines whether Arjun appears to fall within the ten-day exception.

Let’s walk the same question through four designs.

### Text-to-SQL

![Figure 6.1. An agent uses the database schema to generate SQL, validate it, execute it and summarise the result.](images/6-1.svg)

The agent can retrieve the order, item, category, seller and delivery date. For example, the following query uses SQLite date arithmetic and the request date from the conversation.

~~~sql
SELECT o.order_id, i.item_id, p.product_name,
       p.category, i.seller_id, sh.delivery_date,
       CAST(julianday('2026-10-12')
            - julianday(sh.delivery_date) AS INTEGER)
         AS days_since_delivery
FROM orders o
JOIN order_items i ON i.order_id = o.order_id
JOIN products p ON p.product_id = i.product_id
JOIN shipment_items si ON si.item_id = i.item_id
JOIN shipments sh ON sh.shipment_id = si.shipment_id
WHERE o.customer_id = 'C101'
  AND o.order_id = 'O1001'
  AND i.item_id = 'I05'
  AND sh.status = 'Delivered';
~~~

The result identifies the external SSD, Electronics, S02 and eight elapsed days. If the policy is only available in SharePoint, this database query cannot establish eligibility. The agent can explain the delivery facts and say which policy it still needs.

If the approved policy is already encoded in a database view or service, the system can use it directly. SQL may be sufficient.

### Text-to-SQL with document retrieval

![Figure 6.2. The agent combines transaction queries with retrieval from indexed SharePoint and Veeva Vault documents.](images/6-2.svg)

The agent now searches for return policy text alongside the order details. A search for “return after eight days” could retrieve the general seven-day rule. A search including “damaged electronics” could retrieve the ten-day exception.

Both passages may be genuine. Ranking them by similarity doesn’t decide which one governs this particular order. If the first passage is all the model sees, an apparently well-supported answer can still deny an eligible request.

### Enriched metadata and business rules

![Figure 6.3. A semantic layer and metadata filters narrow the records and documents before a rule engine evaluates eligibility.](images/6-3.svg)

Add filters for the product category, damage reason, effective date, document type and seller. Use the semantic layer to identify the delivery event for I05. Pass the facts and the applicable rule to the returns service.

For a business with a manageable set of stable exceptions, this can answer Arjun’s question correctly. It is the baseline I’d want to see before recommending a knowledge graph.

### Ontology-aware agent

![Figure 6.4. Intent resolution uses an enterprise knowledge graph and ontology to plan SQL, document and API calls before assembling evidence and evaluating rules.](images/6-4.svg)

The agent starts with a business concept, **return eligibility**, and asks what evidence that concept requires.

![Figure 6.5. Eligibility depends on the item, delivery event, category, condition, seller agreement, policy and evidence requirements.](images/6-5.svg)

| Step | Relationship followed | What it resolves |
|---|---|---|
| 1 | O1001 contains I05 | The affected line is the SSD |
| 2 | I05 shipped in SH04 | Delivery was 4 October |
| 3 | P105 belongs to Electronics | Look for an electronics rule |
| 4 | I05 sold by S02 | Check Digital Square’s agreement |
| 5 | Damage and category match POL-ELEC-021 | The ten-day exception applies |
| 6 | Policy documented in DOC-8821 §4.2 | Opening the packaging is permitted |
| 7 | Policy references SOP-DAMAGE-040 | Photos and physical inspection are required |

The graph gives the agent a way to discover dependent facts. SQL retrieves the correct transaction. Document retrieval supplies the actual clause. The decision service checks the rule. The model can now explain the result in language the customer understands.

### Four ways to answer the same question

Imagine the returns team changes the policy tomorrow. Where would you look to see how the agent finds the right clause? That’s a useful way to compare the four designs we’ve just walked through.

| Design | How it finds the evidence | What I’d check on day eight |
|---|---|---|
| Text-to-SQL | Joins I05 to SH04 and reads the delivery date. | Does it stop at eight days when the policy is outside the database? |
| SQL + document retrieval | Searches policy text using facts from the order. | Does it find the electronics exception alongside the general rule? |
| Enriched metadata + rules | Uses agreed fields and filters to select a rule for the returns service. | Do the filters include damage, category, seller and the applicable version? |
| Ontology-aware agent | Follows modelled links from the item to the shipment, category, agreement and policy. | Can it trace each dependency and flag a missing link before calling the returns service? |

The last two designs can give Arjun the same answer. I’d want to know whether another team, investigating damage claims by seller, could reuse the path we just built. That’s where I’d look for the value of modelling it explicitly.

### What should Arjun hear?

> Yes, you can request a return. Your SSD was delivered on 4 October, and you contacted us on 12 October. That’s eight days after delivery, within the ten-day window for damaged electronics. Opening the packaging is allowed.
>
> Please upload photographs of the damage. The item will need to be inspected before the ₹6,000 refund can be approved.

The supporting reference is **Electronics Return Policy POL-ELEC-021, version 2.1, DOC-8821 §4.2**. The seller agreement introduces no additional restriction in this example.

The customer is eligible to request the return. Photographic evidence is pending. The refund has not been approved at this point. Remember the successful refund we saw earlier for R01? That came later.

### How much context should we send to the model?

![Figure 6.6. From 500 tables, 2,000 documents, 150 APIs and 300 metrics, the agent selects relevant tables, policies, tools and rules.](images/6-6.svg)

Imagine an enterprise with 500 tables, 2,000 documents, 150 APIs and 300 metrics. These are illustrative inventory counts. Which of them would help answer Arjun’s question?

The agent needs a small part of the order, the relevant delivery event, the product category, the applicable policy and agreement, and the outstanding evidence. It has no reason to include details of the other customers, every product in the catalogue or the finance team’s entire cost-centre hierarchy.

A relationship model can help select those inputs. Traversal can also expand into dozens of irrelevant neighbours. For this request, stop when the evidence needed for the decision is present, or identify the missing fact. Follow access permissions throughout. Whether the resulting prompt uses fewer tokens is an empirical question.

### What is happening with Bengaluru Warehouse?

![Figure 6.7. Persona, conversation history, enterprise ontology and permissions shape financial, operational, logistics and quality views.](images/6-7.svg)

Consider the same question coming from four people.

| Person asking | Likely meaning | Useful evidence |
|---|---|---|
| Finance analyst | What is the financial impact? | Refunds and approved cost allocations |
| Warehouse manager | Is dispatch falling behind? | Pending work, throughput and dispatch times |
| Logistics lead | Are shipments reaching customers on time? | Carrier events and delayed deliveries |
| Quality lead | Are damaged-item returns increasing? | Returned units, reasons and units delivered |

If the preceding conversation concerned I05, it makes sense to begin with damage reports for comparable products dispatched from WH02. If the conversation starts with the warehouse question alone, ask which measure and period the user wants.

A single damaged SSD does not establish that Bengaluru has a quality problem. We would need a comparison period, a denominator and evidence about where the damage occurred. Even in O1001, the delayed shipment came from Hyderabad while the damaged item came from Bengaluru. Grouping every issue under the order’s warehouse would give us a misleading story.

### What changed for the agent?

At the beginning, three valid SQL queries produced three different totals. We resolved the ambiguity by defining the measure.

For Arjun’s return, we needed to identify the right item, the delivery event, the product category, the seller agreement and the policy exception. A well-designed metadata layer can encode that path. An ontology makes the roles and relationships explicit so other questions can reuse them.

The architectural decision comes down to the work people keep repeating. If support, logistics and finance all spend time reconstructing the same connections, those connections deserve to be modelled and maintained. If one approved query already answers the question reliably, keep it simple.

## References

- [InfoQ — The introduction of Facebook’s Graph API](https://www.infoq.com/news/2010/04/facebook-graph-api/)
- [Microsoft — Microsoft Graph general availability announcement](https://devblogs.microsoft.com/microsoft365dev/connect-2015-office-extensibility-news/)
- [Microsoft Learn — Microsoft Graph overview](https://learn.microsoft.com/en-us/graph/overview)
- [Facebook Engineering — GraphQL, a data query language](https://engineering.fb.com/2015/09/14/core-infra/graphql-a-data-query-language/)
- [W3C — RDF and OWL recommendations announcement](https://www.w3.org/press-releases/2004/sws/)
- [W3C — RDF 1.1 Concepts and Abstract Syntax](https://www.w3.org/TR/rdf11-concepts/)
- [W3C — RDF Schema 1.1](https://www.w3.org/TR/rdf-schema/)
- [W3C — OWL 2 Web Ontology Language Primer](https://www.w3.org/TR/owl2-primer/)
- [W3C — SPARQL 1.1 Query Language](https://www.w3.org/TR/sparql11-query/)
- [W3C — R2RML, the RDB to RDF Mapping Language](https://www.w3.org/TR/r2rml/)
- [Databricks — Introducing Unity Ontology](https://www.databricks.com/blog/introducing-unity-ontology-open-governed-context-layer-enterprise-ai)
- [Palantir Foundry — Ontologies overview](https://www.palantir.com/docs/foundry/ontologies/ontologies-overview)
- [Palantir Foundry — Link types overview](https://www.palantir.com/docs/foundry/object-link-types/link-types-overview)
- [NVIDIA — NVIDIA and Palantir on critical supply chains](https://nvidianews.nvidia.com/news/nvidia-and-palantir-bring-sovereign-intelligence-to-critical-supply-chains)
- [NVIDIA — Supply chain optimisation with cuOpt](https://blogs.nvidia.com/blog/cuopt-ai-software-supply-chain/)
