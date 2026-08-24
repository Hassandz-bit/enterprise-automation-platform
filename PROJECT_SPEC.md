# Enterprise Automation Platform — Project Specification

## 1. حالة الوثيقة ونطاق التنفيذ

هذه الوثيقة هي المرجع التنفيذي الأول لمنصة **Enterprise Automation Platform**، وهي منصة SaaS متعددة المؤسسات (**Multi-Tenant**) موجهة لإدارة العمليات المؤسسية والطلبات والمراسلات والوثائق وسير العمل. المستودع بدأ فارغًا بلا ملفات أو commits، ولذلك يقتصر هذا التغيير على **Phase 0: Foundation & Security Contract**. لا تُعد هذه المرحلة تنفيذًا لوحدات الأعمال، ولا تحتوي على بيانات تجريبية أو أسرار أو مفاتيح وصول.

| الحقل | القيمة |
|---|---|
| اسم المنتج | Enterprise Automation Platform |
| المستودع | [Hassandz-bit/enterprise-automation-platform](https://github.com/Hassandz-bit/enterprise-automation-platform) |
| Supabase project reference | `onliwwdfwijtqkvdjcir` |
| النطاق الحالي | Phase 0 فقط |
| حالة الانتقال إلى Phase 1 | متوقفة إلى حين مراجعة المستخدم وقبول Phase 0 |
| المبدأ الأمني الحاكم | Database RLS + server-side authorization، وليس الواجهة وحدها |

> **قاعدة المرحلة:** لا يجوز الانتقال إلى Phase 1 قبل مراجعة هذه الوثيقة، مراجعة migration، ومراجعة نتائج الاختبارات.

## 2. الرؤية ونطاق المنتج الكامل

المنتج النهائي منصة SaaS قابلة للتكوين، بحيث تمتلك كل مؤسسة بياناتها ومستخدميها وأقسامها وفروعها وصلاحياتها دون إمكانية الوصول إلى بيانات مؤسسة أخرى. يجب أن يدعم المنتج واجهة عربية RTL، إلى جانب الفرنسية والإنجليزية LTR، مع إبقاء النصوص والترجمات قابلة للإدارة دون ربط منطق الأعمال بلغة واحدة.

يشمل النطاق المستقبلي المصادق عليه الوحدات التالية، على أن تُنفّذ تدريجيًا وليس دفعة واحدة:

| المجال | النطاق الوظيفي المستقبلي |
|---|---|
| الهوية والوصول | Authentication، Profiles، المؤسسات، الأدوار، الصلاحيات، جلسات آمنة |
| الهيكل المؤسسي | Organizations، Branches، Departments، عضويات المستخدمين |
| الحوكمة | Audit Log، سجل تغييرات قابل للتتبع، سياسات احتفاظ مستقبلية |
| سير العمل | Workflow Engine قابل للتكوين، حالات، انتقالات، شروط، موافقات ورفض |
| النماذج والبيانات | Form Builder، Custom Fields، مخططات إصدارات للنماذج |
| العمليات | Requests، Transactions، Tasks، Assignments، Approvals، Rejections |
| الإشعارات | إشعارات داخلية، وقنوات إضافية لاحقًا خلف واجهة موحدة |
| إدارة الوثائق | GED، الملفات، metadata، versions، permissions، history، تخزين آمن |
| المراسلات | Incoming & Outgoing Correspondence، الربط بالوثائق والطلبات |
| الذكاء الاصطناعي | OCR-ready architecture وAI Assistant architecture بعزل المؤسسة وبـ human confirmation للعمليات الحساسة |
| التقارير | Dashboards وReports مع استعلامات محكومة بنطاق المؤسسة والصلاحيات |
| إعدادات المؤسسة | تفعيل وتعطيل الوحدات، التوطين، سياسات المؤسسة، الإعدادات التشغيلية |

## 3. التقنية المعتمدة وقيودها

التقنية المستهدفة هي **Next.js App Router، React، TypeScript، Tailwind CSS، Supabase PostgreSQL، Supabase Auth، Supabase Storage، PostgreSQL RLS، وبنية متوافقة مع Vercel**. يدعم Next.js تنظيم المصدر داخل `src` واستخدام App Router، كما أن route groups وprivate folders مناسبان لفصل تنظيم المسارات عن عناوين URL.[1]

| الطبقة | القرار | القيد |
|---|---|---|
| Web | Next.js App Router + React + TypeScript | لا تُعتبر الواجهة حدًا أمنيًا |
| Styling | Tailwind CSS | RTL/LTR عبر طبقة تصميم موحدة |
| Identity | Supabase Auth | التحقق على الخادم، وعدم الوثوق ببيانات جلسة غير مُعاد تحققها |
| Data | Supabase PostgreSQL | كل جدول exposed يملك RLS وسياسات صريحة |
| Files | Supabase Storage | صلاحيات الملفات تُصمم مع metadata وقواعد المؤسسة |
| Authorization | PostgreSQL RLS + server-side authorization | لا يُسمح بتجاوز RLS لإصلاح خطأ واجهة |
| Deployment | Vercel-compatible | الأسرار تُحقن عبر بيئة النشر فقط |
| Migrations | Supabase CLI-compatible SQL migrations | كل تغيير schema أو policy داخل migration موثق |

توصي وثائق Supabase بإنشاء عميل خادم لكل طلب عند استخدام SSR، وبالتمييز بين عميل المتصفح وعميل الخادم، كما تحذر من استخدام `getSession()` وحده لاتخاذ قرار حماية على الخادم؛ لذلك ستكون طبقة التحقق الخادمية إلزامية عند تنفيذ Phase 1.[2]

## 4. نموذج العزل متعدد المؤسسات

### 4.1 invariant أمني

كل سجل أعمال مستقبلي يجب أن يحتوي على `organization_id uuid not null`، أو أن يكون تابعًا لسجل يحمل هذا العمود مع علاقة مرجعية تمنع الانتماء إلى مؤسسة أخرى. لا يجوز قبول `organization_id` من العميل باعتباره مصدر الحقيقة. يحدد الخادم المؤسسة الفعالة من هوية المستخدم وعضويته، ثم تفرض RLS النتيجة داخل PostgreSQL.

العزل يعتمد على طبقتين متكاملتين:

| الطبقة | المسؤولية | ما الذي تمنعه |
|---|---|---|
| Server-side authorization | التحقق من الهوية، العضوية، الدور، الصلاحية، ونطاق الفرع أو القسم قبل تنفيذ الإجراء | الطلبات غير المصرح بها وسوء استخدام منطق التطبيق |
| PostgreSQL RLS | تقييد الصفوف في كل استعلام وكتابة داخل قاعدة البيانات | تسريب البيانات عبر API أو استعلام ناقص أو أداة خارجية |

توضح وثائق Supabase أن RLS تعمل كقاعدة وصول على مستوى الصفوف، وأن وجود policy لا يلغي grants؛ لذلك يجب ضبط RLS وgrants في migration واحدة، مع كتابة الاختبارات في التغيير نفسه.[3]

### 4.2 قواعد البيانات والصلاحيات

سيُستخدم `auth.uid()` لربط الطلب بالمستخدم المصادق عليه، وستُخزن بيانات التفويض القابلة للتغيير في جداول تطبيقية محمية، لا في `user_metadata` الذي يستطيع المستخدم تعديله. ستُستخدم `app_metadata` أو جداول العضوية المحمية فقط عند الحاجة إلى claims مستقرة، مع اعتبار أن claims قديمة إلى أن تُجدد الجلسة.[3]

لا يجوز استخدام `service_role` أو secret key في المتصفح أو في أي bundle يصل إلى المستخدم. أي عملية إدارية مستقبلية تحتاج bypass لـ RLS يجب أن تبقى على الخادم خلف endpoint محمي وتدقيق واضح؛ والأصل هو عدم الحاجة إلى bypass في العمليات العادية.[3]

### 4.3 علاقات الهيكل المؤسسي ونطاق الصلاحيات

سيُبنى النموذج المستقبلي حول العلاقة التالية:

```text
organizations
  └── branches
       └── departments
            └── organization_memberships (user belongs to organization)
                 └── role_assignments (role + permission set + explicit scope)
```

تظل `organization_memberships` علاقة الانتماء الأساسية إلى المؤسسة. لا تُحشر قائمة الفروع أو الأقسام داخل صف العضوية؛ بل تُستخدم لاحقًا جداول assignment مستقلة تسمح للمستخدم الواحد بعدة نطاقات في المؤسسة نفسها. هذا يدعم الحالات التالية دون كسر tenant isolation:

| المستوى | المعنى | مثال وصول |
|---|---|---|
| Organization scope | العضوية تغطي المؤسسة كاملة | قراءة بيانات كل الفروع والأقسام المسموح بها داخل المؤسسة |
| Branch scope | العضوية/التعيين يغطي فرعًا واحدًا أو عدة فروع | `Branch 2` فقط أو مجموعة فروع محددة |
| Department scope | التعيين يغطي قسمًا واحدًا أو عدة أقسام داخل فروع محددة | `HR` في `Branch 2` |

يجب أن تكون كل scope مرتبطة بـ `organization_id`، وأن تمنع القيود والعلاقات المركبة عبور المؤسسة. النموذج المقترح لجداول لاحقة هو `branches(organization_id, id)`، و`departments(organization_id, branch_id, id)`، ثم `role_assignments(membership_id, role_id, scope_type, scope_id)` مع تحقق خادمي وRLS. لا تُنشأ هذه الجداول في Phase 0.

لمنع hard-coding، يعرّف النظام المفاهيم التالية قبل إضافة وحدات الأعمال:

| المفهوم | التعريف |
|---|---|
| Role | اسم قابل للإدارة مثل `HR Manager` أو `Finance Auditor`، وليس صلاحية منفردة |
| Permission | فعل محدد على مورد مثل `requests.read` أو `documents.approve` |
| Role assignment | إسناد Role إلى Membership داخل مؤسسة مع scope محدد |
| Scope | النطاق الذي يحدده الإسناد: مؤسسة، فرع، قسم، أو مجموعة صريحة منها |

يجب أن يستطيع النموذج تمثيل إسنادين للمستخدم نفسه، مثل `HR Manager` على `Org A / Branch 2 / HR` و`Finance Auditor` على `Org A / All Branches`. لا يكفي ربط Role بالمؤسسة فقط. وفي كل طلب، يثبت الخادم الهوية والعضوية والصلاحية وscope المطلوبة، ثم تظل RLS هي حد الصفوف النهائي. لا يثبت Phase 0 كتالوج Roles أو واجهة إدارة، بل يثبت هذا العقد فقط:

```text
auth.users
  └── organization_memberships ── organizations
                                  ├── branches
                                  ├── departments
                                  ├── role_assignments
                                  └── business records (each with organization_id)
```

## 5. تنظيم التطبيق

سيُفصل منطق المسارات عن الوحدات والطبقات المشتركة. التنظيم المستهدف هو:

```text
src/
├── app/                    # App Router routes and layouts only
├── components/             # shared UI components
├── features/               # business capabilities, one bounded context per folder
├── lib/
│   ├── authz/              # server-side authorization contracts and policies
│   ├── supabase/            # browser/server clients, added in Phase 1
│   ├── tenancy/             # organization context and tenant guards
│   └── i18n/                # locale and direction helpers
└── types/                   # generated/shared TypeScript types
supabase/
├── migrations/              # ordered, immutable SQL migrations
└── tests/                   # pgTAP database policy tests
 tests/                       # fast repository-level contract tests
```

يُستخدم `app` للمسارات فقط قدر الإمكان، وتُحجز الوحدات في `features` كي لا تتحول المكونات إلى طبقة وصول مباشر للبيانات. لا تُنشأ route عامة لمجرد وجود ملف داخل `app`؛ ولا تُضاف شاشات أعمال قبل اكتمال عقد التفويض والاختبارات.

## 6. المصادقة والتفويض

سيكون تدفق الوصول المستقبلي كالآتي: يثبت الخادم claims/هوية جلسة Supabase، يحمّل العضويات الفعالة، يحدد `organization_id` المسموح، يتحقق من الصلاحية المطلوبة، ثم ينفذ الاستعلام بعميل خادم مرتبط بجلسة المستخدم. RLS تعيد التحقق من نطاق الصفوف حتى إذا أخطأ مسار التطبيق.

| قرار | تطبيقه |
|---|---|
| `authentication` | Supabase Auth، مع حماية المسارات على الخادم |
| `authorization` | صلاحيات قابلة للتكوين مرتبطة بعضوية مؤسسة، مع تحقق server-side |
| `organization context` | سياق خادم صريح لا يُقبل من body دون تحقق |
| `branch/department scope` | امتداد لاحق لقواعد العضوية والصلاحيات، لا يعتمد على إخفاء عناصر UI |
| `auditability` | كل mutation حساس يسجل actor، organization، action، target، time، metadata |
| `human confirmation` | AI لا ينفذ إجراء حساسًا مباشرة؛ يمرر اقتراحًا إلى تأكيد بشري ثم command محكوم |

## 7. Audit Log boundary

سيكون Audit Log سجلًا **append-oriented** ومربوطًا بالمؤسسة، ويحتوي على الحد الأدنى التالي لكل حدث:

| الحقل | الغرض |
|---|---|
| `actor_user_id` | المستخدم أو النظام الذي نفذ العملية، مع دعم actor system عند الحاجة |
| `organization_id` | المؤسسة المالكة للحدث، ولا يقبل قيمة غير مشتقة ومتحقق منها |
| `action` | الفعل المعياري مثل create/update/approve/reject |
| `resource` | نوع المورد أو aggregate المتأثر |
| `resource_id` | معرّف المورد المتأثر |
| `before` | الحالة السابقة المنقحة عند الحاجة |
| `after` | الحالة اللاحقة المنقحة عند الحاجة |
| `occurred_at` | وقت الخادم UTC |
| `correlation_id` | ربط الحدث بالطلب أو العملية الموزعة |
| `request_metadata` | IP/device/request metadata عند وجود أساس قانوني وتشغيلي لذلك |

سيُحفظ السجل مستقبلًا في جدول غير مكشوف للـ Data API أو في schema محمية، وتُنفذ الكتابة عبر server-side mutation داخل نفس transaction أو عبر آلية trigger موثوقة. لا يحصل `anon` أو `authenticated` على `UPDATE` أو `DELETE` أو `INSERT` مباشر على سجل التدقيق، حتى لو امتلك المستخدم صلاحيات على بيانات المؤسسة الأخرى. لذلك لا يعتمد المنع على إخفاء زر في UI: ستفرض grants وschema exposure والسياسات نفسها المنع، مع إبقاء مفتاح الإدارة server-only، وإضافة اختبارات تثبت أن:

```sql
update audit_logs ...; -- denied for ordinary application roles
delete from audit_logs ...; -- denied for ordinary application roles
```

أي إصلاح أو احتفاظ أو تصحيح إداري لسجل التدقيق يجب أن يكون server-side، مقيدًا ومُدققًا، ولا يسمح للمستخدم العادي بمحو الأثر الذي يخصه. يجب أن تتضمن كل mutation حساسة actor وtenant وcorrelation ID، وأن تفشل العملية أو تدخل مسارًا واضحًا إذا تعذر تسجيل الحدث.

## 8. الملفات والوثائق والذكاء الاصطناعي

سيُصمم GED على فصل metadata عن binary objects: metadata مرتبطة بالمؤسسة والكيان التجاري، والملف داخل Storage path لا يضمن وحده العزل. ستشمل الوثيقة المستقبلية رقم إصدار، hash، mime type، size، uploader، permissions، history، وربطًا اختياريًا بالمراسلات أو الطلبات. لا يُرفع أي ملف في Phase 0.

ستكون بنية OCR-ready قائمة على pipeline غير متزامن: upload آمن، سجل معالجة، استخراج نص، confidence، مراجعة بشرية، ثم حفظ النسخة المستخرجة مع provenance. أما AI Assistant فسيعمل ببيانات tenant-scoped فقط، وسيُمنع من تنفيذ تغييرات حساسة ما لم يقدّم المستخدم تأكيدًا صريحًا عبر مسار خادمي قابل للتدقيق.

## 9. التوطين واتجاه الواجهة

اللغة الافتراضية العربية مع `dir="rtl"`، وتُدعم الفرنسية والإنجليزية مع `dir="ltr"`. لا تُكتب النصوص المعروضة للمستخدم داخل منطق الأعمال، ولا تُبنى الواجهة على افتراض أن النص أو الأزرار تبدأ من اليسار. يجب أن تكون التواريخ والأرقام والتنسيق قابلة للتوطين، وأن تبقى مفاتيح الترجمة مستقرة عبر الإصدارات.

## 10. خطة المراحل وحاجز المراجعة

| المرحلة | المحتوى | حالة القرار |
|---|---|---|
| Phase 0 | مواصفة، هيكل أساس، عقد الأمان، migration أولية، اختبارات RLS/authorization | قيد التنفيذ ثم تتوقف للمراجعة |
| Phase 1 | تهيئة Next.js وSupabase clients وAuth/Profiles وOrganizations الأساسية | ممنوعة قبل قبول Phase 0 |
| Phase 2 | Branches/Departments، memberships، Roles/Permissions، Audit Log | لاحقة |
| Phase 3 | Workflow Engine وForm Builder وRequests/Tasks/Approvals | لاحقة |
| Phase 4 | GED والمراسلات والإصدارات والتخزين | لاحقة |
| Phase 5 | Dashboards/Reports، OCR pipeline، AI Assistant، إعدادات الوحدات | لاحقة |

**معيار قبول Phase 0** هو أن تكون الحدود واضحة، وأن توجد migration قابلة للمراجعة لا تحتوي على أسرار أو bypass غير مبرر، وأن تنجح اختبارات العقد المحلية، وأن تكون اختبارات pgTAP جاهزة للتشغيل عند توفر Supabase CLI وPostgreSQL محليًا أو في بيئة CI.

## 11. مراجع تقنية

[1]: https://nextjs.org/docs/app/getting-started/project-structure "Next.js — Project structure and organization"
[2]: https://supabase.com/docs/guides/auth/server-side/creating-a-client "Supabase — Creating a Supabase client for SSR"
[3]: https://supabase.com/docs/guides/database/postgres/row-level-security "Supabase — Row Level Security"
