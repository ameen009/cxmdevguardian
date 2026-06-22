# Project Map: cxm

| Module | Domain | Implemented Features |
|--------|--------|----------------------|
| activity | Activity | metadata, UI |
| activity-planning | Activity Planning | activity assignment rules, survey, KPI, task, messaging, objectives, search, mock server |
| admin | Administration | admin configuration, search |
| agent-inbox | Agent Inbox | assignment, event handling |
| agentdesk | Agent Desktop | session management, interaction types, entity configuration |
| ai-agent | AI Agent | conversation, session, ingestion, RAG, test cases, event handling |
| ai-core | AI Core | embeddings |
| amazon-connect | Telephony | CTI integration, gRPC bridge |
| analytics | Analytics | story management, SAC integration, user sync, metadata reconciliation, KPI, widget |
| analytics-insight | Analytics | KPI results |
| appointment | Appointment | party roles, responsibility, document types, status, priority, create-with-reference, search |
| approval | Approval | process definition, approval workflow, task center, notification, reason codes, data privacy |
| argo-dummy | Infrastructure | (none) |
| audit | Audit | audit logging, archive, retention, application log, read service |
| batch | Batch | async batch, batch events |
| bdf-enabler | Data Foundation | data outbound, data subscription, tenant management |
| build-apps-setup | Platform | build apps setup |
| builtin-support | Support | enable now, tenant gRPC |
| business-alerts | Alerting | alert groups, alert types, job scheduling, event handling |
| business-document | Document | document design, layout, versioning, impex, text, approval, create-with-reference |
| business-expression | Rules Engine | expression evaluation, decision tables, versioning, event handling |
| business-partner | Master Data | archive |
| c4c-ticket | C4C Integration | ticket replication, IAM delegate |
| c4cadapter | C4C Integration | outbound replication |
| c4ces | C4C Integration | C4CES integration |
| cadence | Sales | cadence design, proposals, events, sales unit |
| calendar | Calendar | holiday calendar, working day calendar, event color configuration, general settings, search |
| call-list | Sales | call list categories, participants, target groups, responsibility, data privacy, search |
| campaign | Campaign | campaign execution, interaction, code lists, configuration, outbound/inbound, search |
| case | Service | case flow, case templates, item management, responsibility, data privacy, AI agent, approval, search |
| channel | Channel | MTA provider, email inbound/outbound, IMAP |
| chat | Chat | chat interaction, data privacy, notes, IAM delegate, search |
| chatbot | Chatbot | NLP, integration |
| claim | Service | claim types, data privacy, retention |
| code-list-restrictions | Configuration | code list, translations, custom code list, enrichment |
| config | Configuration | configuration, gRPC |
| configuration-package | Configuration | package management, versioning, impex, cross-cluster, artifact types |
| coral | UI Framework | advanced filter, UI components |
| crm-engagement-context | Engagement | entity config, ingest, read/write services |
| cti | CTI | contact center, configuration, gRPC |
| custom-service-bridge | AI/Extensibility | agent orchestration, MCP bridge |
| customer360 | Customer Intelligence | 360 insights, key metrics, S4HANA integration, signals, data privacy, KPI |
| data-impex | Data Management | import/export, monitoring, landing |
| data-xpel | Data | data producer |
| dataprotectionprivacy | Data Privacy | DPP disclosure, retention |
| dbmigration | Infrastructure | database migration |
| delivery-manager | Platform | deployment management, provisioning, scanning, notifications, Kubernetes |
| digital-selling-workspace | Sales | workspace UI |
| document | Document | document management, search, scanning, thumbnails, archiving, embeddings, gRPC |
| document-extraction | Document | extraction, templates, catalog, schema, configuration |
| document-flow | Document | document flow, related entities, gRPC |
| end-user-feedback | Feedback | survey types |
| enrichment | Enrichment | registry, enrichment gRPC |
| esm-ai-core | AI | AI core service |
| esm-common | ESM | condition evaluation, rules, iFlow integration, gRPC |
| esm-finance | ESM | finance metadata |
| event-bridge | Integration | outbound events, broker config, custom inbound, monitoring |
| events | Eventing | event consumer, event monitoring, event service, operator |
| example | Example | (none) |
| extensibility | Extensibility | custom objects, assignment rules, page layouts, flex mashup, workspace |
| extensibility-demo | Extensibility | demo account, MCP client |
| external-navigation | Navigation | external navigation, gRPC |
| external-replica | Integration | service order replica, service quotation replica |
| feature-enablement | Platform | customer feature flags |
| feedback | Feedback | feedback definition, flow configuration, data privacy, gRPC |
| flags-favorites-tags | UX | flags, favorites, tags, search |
| form | Form | form design, layout, versioning, impex, variants, controls |
| groupware-ssi | Integration | groupware SSI, OEM tenant provisioning |
| homepage-infra | Shell | homepage, admin UI |
| hyper-notes | Notes | note types, replication, host type mapping, search |
| i18n | Internationalization | country, currency, language, timezone, phone number, fiscal period, exchange rate |
| iac | Infrastructure | Kubernetes, Kafka, monitoring, Istio, AWS, secrets |
| iam | IAM | users, roles, OAuth, SAML, OIDC, SCIM, certificates, secure store |
| iceberg | Data | iceberg gRPC |
| insights | Insights | highlights, signals, key metrics, data privacy, account hierarchy, AI summary |
| insights360 | Insights | 360 metrics, last interaction, product insights, job |
| integration | Integration | data connector, communication configuration, event monitoring, outbound sync, receiver determination |
| interaction-email | Email | email interaction, notifications, search |
| job-scheduler | Platform | job scheduling, Kubernetes jobs, runs, gRPC |
| knowledgebase | Knowledge | articles, solution base, provider configuration |
| language-adaptation | Localization | business document, code list, form, message adaptation |
| lead | Sales | party processing, responsibility, items, data privacy, duplicate check, enrichment, search |
| letter-interaction | Interaction | letter interaction, data privacy, notes, IAM delegate, search |
| library | Content | library management, MIME configuration, search |
| mashup | UI | mashup authoring, repository |
| mdi-adapter | Master Data | MDI integration, event gRPC |
| metadata | Platform | metadata data service, gRPC |
| ml-aiagent-enabler | AI | AI agent tools, configuration, traces, event handling |
| ml-biz-interaction-insight | ML | interaction insight, GenAI settings, event handling |
| ml-buy-intent-insight | ML | buy intent, enrichment job |
| ml-categorizer | ML | case type detection, category inference, priority determination |
| ml-cner | ML | custom named entity recognition, entity extraction, GenAI settings |
| ml-digital-assistant | AI | digital assistant, tenant mapping |
| ml-duplicate-check | ML | duplicate check, account deduplication, settings |
| ml-nba | ML | next best action results |
| ml-nlp-foundation | ML | text summarization, GenAI summaries, profanity, NLP gRPC |
| ml-nlp-topic-analyzer | ML | topic analysis, event handling |
| ml-recommendation | ML | product recommendation, email draft, similar case, entity query |
| ml-scenario-mngmnt | ML | ML scenario management, GenAI inference, BYO model, prompt extension |
| ml-scoring | ML | lead/opportunity scoring, custom fields, readiness check |
| mobile | Mobile | admin, metadata, gRPC |
| monitoring | Monitoring | control panel, database monitoring |
| msteams | Integration | MS Teams, MS Auth, MS Graph |
| n-protos | Platform | gRPC stubs (master data, party processing, territory, org unit) |
| notification | Notification | notification, counter, events |
| number-range | Configuration | number range configuration, mock server |
| onboarding | Platform | onboarding UI |
| opportunity | Sales | party processing, approval, forecast, items, responsibility, document flow, create-with-reference, search |
| output-management | Output | template management, decision table mapping, output rules |
| perfect-store | Sales | store valuation, engagement map, point of engagement, IAM delegate |
| person-interaction | Interaction | person interaction types, data privacy, notes, IAM delegate, search |
| phone | Interaction | phone call, data privacy, notes, IAM delegate, search |
| pricing | Pricing | pricing calculation, condition types, pricing procedures, master data replication, customization |
| product | Product | archive |
| product-list | Product | product list, categories, IAM delegate, search |
| product-metrics | Analytics | usage metrics, API data, user analytics, event tracking |
| promotion | Sales | promotions, party roles, product groups, objectives, configuration, search |
| push-notification | Notification | push notification |
| qual-xm-discover | Feedback | XM Discover integration |
| rel-manager | Relationship | relationship intelligence, engagement tracking, sync monitoring, retention |
| release-toggle | Platform | feature flags, environment management, edge flags |
| replication-monitor | Integration | replication monitoring, events, tenant |
| responsibility | Responsibility | responsibility evaluation, recipient determination, employee groups |
| return-order | Service | return order, data privacy, responsibility, retention, search |
| rex-adapter | Integration | REX adapter |
| sales-contract | Sales | party processing, approval, items, responsibility, document flow, subscription contract, search |
| sales-navigator | Sales | sales navigator integration |
| sales-order | Sales | party processing, approval, items, responsibility, document flow, data privacy, create-with-reference, search |
| sales-planning | Sales | sales intelligence, intent topics, signals, event handling |
| sales-playbook | Sales | playbook actions, items, approval, multi-object coverage |
| sales-quote | Sales | party processing, approval, items, responsibility, document flow, data privacy, create-with-reference, search |
| sales-target-plan | Sales | target plan, target distribution, responsibility, search |
| sapstart-content | Platform | start content |
| search | Search | search service, semantic search, MCP, admin, monitoring |
| selfservice | Self-Service | catalog, catalog items, requester groups, IAM delegate |
| service-catalog | Service | catalog, categories, enrichment, search |
| service-confirmation | Service | item categories, item types, migration |
| service-contract | Service | item categories, service contract types, gRPC, search |
| service-level | Service | entity enrichment, product metrics gRPC |
| service-object | Service | registered products, installed base, functional location, data privacy, responsibility, enrichment |
| service-order | Service | item categories, data privacy, responsibility, retention, rejection reason, migration, search |
| service-quotation | Service | item categories, data privacy, responsibility, retention, rejection reason, search |
| service-sail | AI/Service | case agent, MCP, chat, action progress |
| shell | Shell | navigation, user context, messaging, Dynatrace, WalkMe, IAM delegate |
| skill | HR/Service | skills, skill groups, skill levels |
| spatial | Spatial | geocoding, routing, clustering, optimization, address validation |
| survey | Survey | survey design, KPI, responsibility, data privacy, replica, search |
| target-group | Marketing | target group, members, configuration, search |
| task | Task | task management, notes, attachments, end-of-purpose, field settings, search |
| templates | Templates | template service, usage tracking, gRPC |
| tenant | Platform | tenant management, operations, usage metrics, data sync |
| time-log | Service | time logging |
| timeline | Timeline | timeline events, source objects, subscribers, event types |
| transcript | Interaction | transcript service, gRPC |
| utilities-collections | Utilities | collections, dunning, write-off, correspondence history, security deposit |
| utilities-common | Utilities | contract account, bank, premise details, address, search |
| utilities-contract-account | Utilities | contract account, credit worthiness, dunning, locks, static code lists, search |
| utilities-financials | Utilities | billing, payments, installment plan, invoicing, dunning, open items |
| utilities-move | Utilities | move in/out, transfer, security deposit, contract account |
| utilities-premise | Utilities | premise, meter reading, disconnection, AMI, point of delivery, search |
| utilities-sales | Utilities | utilities sales contract, sales order, process validation |
| value-mapping | Integration | value mapping, extension mapping, external ID mapping, gRPC |
| visit | Sales | visit types, end-of-purpose, check-in/check-out, field settings, attachments, search |
| visit-activity-planning | Sales | visit activity planning, mock server |
| visit-plan-standard | Sales | visit plan, route plan, visit list, event handling, search |
| visit-planning | Sales | route groups, visit planning, end-of-purpose, field settings, scheduling, search |
| visit-recommendation | Sales | visit recommendation, influencing factors, configuration, statistics |
| warranty | Service | warranty, enrichment, replication, gRPC, search |
| web-components | UI | web components, demo |
| where-used | Platform | where-used tracking, gRPC |
| workflow | Workflow | workflow rules, field update, action triggers, scheduling, event reprocessing, monitoring |