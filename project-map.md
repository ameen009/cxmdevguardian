# Project Map: cxm

| Module | Domain | Implemented Features |
|--------|--------|----------------------|
| activity | Activity | metadata, UI |
| activity-planning | Activity Planning | activity assignment rules, survey, KPI, task, messaging, objectives, search, mock server |
| admin | Administration | admin configuration, search |
| agent-inbox | Agent Inbox | assignment, event handling |
| agentdesk | Agent Desktop | session management, interaction types, entity configuration |
| ai-agent | AI Agent | conversation, session, RAG, ingestion, test cases, event handling |
| ai-core | AI Core | embeddings |
| amazon-connect | Telephony Integration | gRPC bridge, Amazon Connect integration |
| analytics | Analytics | SAC integration, story management, user sync, KPI monitoring, demo data |
| analytics-insight | Analytics | KPI results |
| appointment | Appointment | party roles, responsibility, document types, status, priority, configuration, create-with-reference, gRPC |
| approval | Approval | process definition, approval workflow, task center, reason codes, notification, data privacy, search |
| argo-dummy | Infrastructure | (none) |
| audit | Audit | audit log, application log, archive, retention |
| batch | Batch | batch processing, event handling |
| bdf-enabler | Data Federation | data outbound, data subscription, tenant management |
| build-apps-setup | Platform Setup | build apps configuration |
| builtin-support | Support | enable now, tenant gRPC |
| business-alerts | Business Alerts | alert groups, alert types, job scheduling, event handling |
| business-document | Business Document | document layout, document versioning, impex, text management, document control, configuration package |
| business-expression | Business Expression | expression evaluation, decision tables, event handling, gRPC, mock server |
| business-partner | Master Data | archive |
| c4c-ticket | C4C Integration | ticket replication, IAM delegate |
| c4cadapter | C4C Integration | replication, outbound adapter |
| c4ces | C4C Integration | C4CES integration |
| cadence | Sales Cadence | cadence design, activity cadence, sales unit, proposals, event handling |
| calendar | Calendar | holiday calendar, working day calendar, event color configuration, general settings, mock server |
| call-list | Call List | call list participants, target groups, end-of-purpose, responsibility, search |
| campaign | Campaign | campaign interaction, execution runs, code lists, configuration, inbound/outbound interaction, gRPC |
| case | Case Management | case flow, case template, item management, responsibility, data privacy, status schema, document types, approval workflow |
| channel | Channel | MTA provider, email inbound/outbound, IMAP, channel configuration |
| chat | Chat | chat interaction, data privacy, note delegate, IAM delegate, gRPC |
| chatbot | Chatbot | NLP, chatbot service |
| claim | Claim | claim types, end-of-purpose retention, IAM delegate |
| code-list-restrictions | Code Lists | code list management, translation, custom code lists, enrichment gRPC |
| config | Configuration | configuration service, gRPC |
| configuration-package | Configuration Package | package versioning, impex, document flow, artifact management, cross-cluster publishing |
| coral | UI Framework | advanced filter, UI component library |
| crm-engagement-context | Engagement Context | entity configuration, ingestion, read/write service |
| cti | CTI | contact center, configuration, gRPC |
| custom-service-bridge | Extensibility | agent orchestration, MCP service |
| customer360 | Customer 360 | S4HANA integration, signals, key metrics, data privacy, preferences, C4C integration |
| data-impex | Data Import/Export | data impex monitor, initial load, event notification |
| data-xpel | Data Export | producer library |
| dataprotectionprivacy | Data Privacy | DPP disclosure, retention |
| dbmigration | Infrastructure | database migration |
| delivery-manager | DevOps | deployment, scanning, provisioning, notifications, IAM, Kubernetes |
| digital-selling-workspace | Sales | workspace UI |
| document | Document Management | document types, search, thumbnails, scanning, archiving, gRPC, embeddings |
| document-extraction | Document Extraction | AI extraction, template management, schema, configuration |
| document-flow | Document Flow | document flow, related entities, gRPC, event service |
| end-user-feedback | Feedback | survey types |
| enrichment | Enrichment | enrichment registry, gRPC |
| esm-ai-core | ESM AI | AI core service |
| esm-common | ESM Common | condition rules, backend integration, evaluation, iFlow configuration |
| esm-finance | ESM Finance | finance metadata |
| event-bridge | Event Bridge | outbound events, broker configuration, custom inbound, monitoring |
| events | Event Infrastructure | event consumer, event monitoring, event service, operator |
| example | Example | (none) |
| extensibility | Extensibility | custom objects, assignment rules, page layouts, flex mashup, dynamic rules |
| extensibility-demo | Extensibility Demo | demo account, MCP client |
| external-navigation | Navigation | external navigation, gRPC |
| external-replica | External Replica | service order replica, service quotation replica |
| feature-enablement | Feature Management | customer feature flags |
| feedback | Feedback | feedback definition, data privacy, flow configuration, response management, gRPC |
| flags-favorites-tags | User Preferences | flags, favorites, tags, search |
| form | Form | form design, form versioning, form layout, impex, controls, configuration package |
| groupware-ssi | Groupware | SSI integration, OEM tenant provisioning |
| homepage-infra | Homepage | homepage service, admin |
| hyper-notes | Notes | note types, host mappings, note replication, gRPC |
| i18n | Internationalization | country, currency, language, timezone, phone number, fiscal period, exchange rates, gRPC |
| iac | Infrastructure | Kubernetes, Kafka, Mongo, Istio, observability, secrets, monitoring |
| iam | Identity & Access | user management, roles, OAuth, SAML, OIDC, SCIM, certificates, security policy |
| iceberg | Data Platform | Iceberg gRPC |
| insights | Insights | highlights, signals, key metrics, pre-visit summary, data privacy, account synopsis |
| insights360 | Insights | 360 metrics, last interaction, product insights, job scheduling |
| integration | Integration | data connector, communication configuration, outbound sync, event monitoring, receiver determination |
| interaction-email | Email Interaction | email interaction, search, notification, data correction |
| job-scheduler | Job Scheduling | job scheduling, Kubernetes jobs, gRPC, run management |
| knowledgebase | Knowledge Base | articles, solution base, provider management |
| language-adaptation | Localization | business document translation, code list adaptation, form adaptation |
| lead | Lead | party processing, responsibility, item management, data privacy, enrichment, search, create-with-reference |
| letter-interaction | Letter Interaction | letter interaction, data privacy, IAM delegate, gRPC |
| library | Library | library management, MIME configuration |
| mashup | Mashup | mashup authoring, repository |
| mdi-adapter | MDI Integration | MDI replication, event gRPC |
| metadata | Metadata | metadata data service, gRPC |
| ml-aiagent-enabler | ML/AI | AI agent tools, execution config, credential management, gRPC |
| ml-biz-interaction-insight | ML/AI | interaction insights, GenAI admin settings, event handling |
| ml-buy-intent-insight | ML/AI | buy intent data, enrichment job |
| ml-categorizer | ML/AI | case type detection, category mapping, training data, priority detection |
| ml-cner | ML/AI | named entity recognition, entity extraction, GenAI settings |
| ml-digital-assistant | ML/AI | digital assistant, tenant mapping, admin settings |
| ml-duplicate-check | ML/AI | duplicate check, admin settings, event handling |
| ml-nba | ML/AI | next best action results |
| ml-nlp-foundation | ML/AI | text summarization, profanity, GenAI case/opportunity summary, gRPC |
| ml-nlp-topic-analyzer | ML/AI | topic analysis, training data, event handling |
| ml-recommendation | ML/AI | email draft recommendation, product recommendation, similar case, training data |
| ml-scenario-mngmnt | ML/AI | GenAI scenarios, BYOS inference, scenario registry, prompt extensions, gRPC |
| ml-scoring | ML/AI | lead/opportunity scoring, training data, event handling |
| mobile | Mobile | admin, metadata |
| monitoring | Monitoring | DB monitoring, control panel |
| msteams | MS Teams | MS Teams integration, auth, graph, chat |
| n-protos | gRPC Stubs | master data, business partner, territory, product, org unit stubs |
| notification | Notification | notifications, notification counter, event handling |
| number-range | Number Range | number range configuration, mock server |
| onboarding | Onboarding | onboarding UI |
| opportunity | Opportunity | party processing, approval workflow, forecast, responsibility, item management, document flow, create-with-reference, gRPC |
| output-management | Output Management | template management, decision table mapping, output rules, gRPC |
| perfect-store | Perfect Store | store valuation, point of engagement, engagement map, IAM delegate |
| person-interaction | Person Interaction | person interaction, data privacy, note delegate, IAM delegate, gRPC |
| phone | Phone | phone interaction, data privacy, note delegate, product metrics |
| pricing | Pricing | pricing calculation, condition types, pricing procedures, master data replication, customization, gRPC |
| product | Product | archive |
| product-list | Product List | product list, category, IAM delegate, gRPC |
| product-metrics | Product Metrics | usage tracking, API data, user analytics, event producer, data enrichment |
| promotion | Promotion | party roles, product groups, promotion mapping, IAM delegate, gRPC |
| push-notification | Notifications | push notifications |
| qual-xm-discover | Qualtrics | XM Discover integration |
| rel-manager | Relationship Intelligence | engagement tracking, sync monitoring, identity configuration, retention, initial load |
| release-toggle | Feature Toggles | feature flags, environment management, gRPC, edge service |
| replication-monitor | Replication | replication monitoring, event handling, tenant management |
| responsibility | Responsibility | responsibility evaluation, recipient determination, employee groups, custom responsibility |
| return-order | Return Order | return reasons, data privacy, responsibility, end-of-purpose, IAM delegate, product metrics |
| rex-adapter | REX Integration | REX adapter REST |
| sales-contract | Sales Contract | party processing, approval workflow, item management, responsibility, document flow, subscription contract |
| sales-navigator | Sales Navigator | sales navigator integration |
| sales-order | Sales Order | party processing, approval workflow, item management, responsibility, document flow, data privacy, create-with-reference |
| sales-planning | Sales Planning | account sales intelligence, intent topics, signals, event handling |
| sales-playbook | Sales Playbook | playbook actions, multi-object playbook items, product actions, approval |
| sales-quote | Sales Quote | party processing, approval workflow, item management, responsibility, document flow, data privacy, pricing |
| sales-target-plan | Sales Target Plan | target distribution, responsibility, configuration, gRPC, event handling |
| sapstart-content | SAP Start | start content management |
| search | Search | elastic search, semantic search, MCP service, UI config |
| selfservice | Self-Service | catalog, catalog items, requester groups, IAM delegate, document management |
| service-catalog | Service Catalog | catalog management, category management, enrichment gRPC, search |
| service-confirmation | Service | item categories, item types, migration, product metrics |
| service-contract | Service | item categories, service contract types, gRPC, search |
| service-level | Service | product metrics, enrichment gRPC |
| service-object | Service | registered products, installed base, functional locations, data privacy, responsibility, enrichment gRPC |
| service-order | Service | item categories, responsibility, data privacy, end-of-purpose, IAM delegate, gRPC |
| service-quotation | Service | item categories, responsibility, data privacy, end-of-purpose, IAM delegate, gRPC |
| service-sail | Service AI | agentic case, MCP, chat, BTP agent |
| shell | Shell | navigation, user context, messaging, IAM delegate, gRPC, Dynatrace |
| skill | Skill | skill groups, skill levels |
| spatial | Spatial | geocoding, map, routing, clustering, optimization, gRPC |
| survey | Survey | survey design, KPI, responsibility, data privacy, question bank, replication, gRPC |
| target-group | Target Group | target group members, configuration, product metrics, search |
| task | Task | document types, end-of-purpose, field settings, notes, attachments, related objects, mock server |
| templates | Templates | template service, template usage, gRPC |
| tenant | Tenant | tenant operations, usage metrics, data sync, SKU assignment, audit logging |
| time-log | Time Log | time log management |
| timeline | Timeline | timeline events, source entities, subscribers, event types |
| transcript | Transcript | transcript service, gRPC |
| utilities-collections | Utilities | dunning, write-off, security deposit, correspondence history, returns |
| utilities-common | Utilities | contract accounts, bank, premise details, addresses, search |
| utilities-contract-account | Utilities | contract account, credit worthiness, dunning, locks, code lists, gRPC |
| utilities-financials | Utilities | billing, invoicing, payments, installment plans, dunning, open items |
| utilities-move | Utilities | move in/out, transfer, security deposit, contract account |
| utilities-premise | Utilities | premise, meter reading, consumption, disconnection, AMI, gRPC |
| utilities-sales | Utilities | utilities sales contract, sales order, process validation, monitoring |
| value-mapping | Integration | code list mapping, extension mapping, gRPC |
| visit | Visit | visit types, end-of-purpose, field settings, attachments, check-in/check-out, mock server |
| visit-activity-planning | Visit Planning | activity planning, mock server |
| visit-plan-standard | Visit Planning | route plan, visit list, event handling, search |
| visit-planning | Visit Planning | route groups, end-of-purpose, field settings, account visit info, scheduling |
| visit-recommendation | Visit Planning | visit recommendations, influencing factors, catalog, statistics |
| warranty | Warranty | warranty management, enrichment gRPC, replication |
| web-components | UI Framework | web components library |
| where-used | Cross-cutting | where-used analysis |
| workflow | Workflow | workflow rules, field updates, action triggers, scheduling, event reprocessing, monitoring |