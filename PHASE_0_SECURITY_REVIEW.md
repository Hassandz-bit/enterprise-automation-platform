# Phase 0 — Security & Architecture Gate Review

## Executive Summary

تمت مراجعة Phase 0 في مستودع [enterprise-automation-platform](https://github.com/Hassandz-bit/enterprise-automation-platform) مراجعة ساكنة وأمنية ضد الملفات الفعلية، migration، اختبارات pgTAP، إعدادات Next.js/TypeScript/Supabase، وسجل Git. لم يتم تعديل أي ملف قائم، ولم تُطبّق أي migration، ولم يتم الوصول إلى Supabase Production، ولم تبدأ Phase 1.

الأساس الحالي يضع **حدًا أوليًا سليمًا للعزل**: الجداول الثلاثة مفعّل عليها RLS وForce RLS، وgrants العميل محدودة، ولا توجد grants لـ `anon`، وسياسات Profiles تمنع انتحال ملكية مستخدم آخر. كما أن دالة `SECURITY DEFINER` تستخدم `set search_path = ''` وأسماء مؤهلة بالـ schema. مع ذلك، لا تكفي هذه الإشارات وحدها لفتح البوابة؛ فاختبارات قاعدة البيانات الفعلية غير قابلة للتشغيل في البيئة الحالية لغياب Supabase CLI وDocker، وملف pgTAP يعلن `plan(11)` بينما يحتوي فعليًا على عشر assertions فقط.

الحكم الأمني هو **PASS WITH CHANGES** وليس PASS كاملًا. لا يوجد في الملفات الحالية دليل على CRITICAL أو HIGH cross-tenant data exposure، لكن توجد تغييرات متوسطة يجب إغلاقها قبل بدء Phase 1: تصحيح عقد اختبار pgTAP وتشغيله في بيئة PostgreSQL/Supabase، وتثبيت قرار النطاق المستقبلي للفروع والأقسام والأدوار، ووضع عقد تدقيق غير قابل للتلاعب قبل إضافة mutations مؤسسية، وإضافة guard يمنع إنشاء جداول exposed بلا RLS وgrants مقصودة.

## Overall Verdict

> **PASS WITH CHANGES**

Phase 1 **غير مسموحة بعد**. يمكن السماح بها فقط بعد إغلاق قسم `BLOCKERS BEFORE PHASE 1` وإعادة تشغيل بوابة المراجعة. لا يجوز تفسير هذا الحكم على أنه اعتماد للمigration في Production أو اعتماد لوحدات أعمال حقيقية.

## Findings

| Severity | Finding | Evidence | Impact | Required Action |
|---|---|---|---|---|
| **MEDIUM** | اختبار pgTAP غير متوازن | `supabase/tests/phase_0_rls.sql:5` يعلن `plan(11)`، بينما توجد assertions فعلية في الأسطر 23، 32، 38، 44، 51، 59، 67، 75، 84، و92؛ أي 10 فقط | سيخفق الاختبار عند تشغيله أو يعطي نتيجة غير صالحة كدليل أمني | تصحيح عدد الخطة أو إضافة assertion مناسبة في تغيير منفصل، ثم تشغيل pgTAP فعليًا. لم يتم الإصلاح هنا لأن المهمة Audit فقط |
| **MEDIUM** | لا يوجد تحقق سلوكي فعلي من PostgreSQL في البيئة الحالية | `PHASE_0_REPORT.md:34` يثبت غياب Supabase CLI وDocker؛ اختبارات `tests/*.test.mjs` تقرأ النصوص ولا تنفذ SQL | لا يوجد دليل تنفيذي حالي على membership escalation أو cross-tenant mutation أو semantics الخاصة بـ `SECURITY DEFINER` | تشغيل migration واختبارات pgTAP في CI أو بيئة Supabase محلية قبل اعتماد Phase 1 |
| **MEDIUM** | نطاق الفروع والأقسام والأدوار غير مثبت في عقد التفويض | `src/lib/tenancy/types.ts:8-18` يحتوي `organizationId` فقط ضمن نطاق المؤسسة، ولا يحتوي `branchId` أو `departmentId` أو scope object؛ و`organization_memberships` لا يحمل role/scope assignments | قد يؤدي تنفيذ Branch/Department permissions لاحقًا إلى إعادة بناء سياق التفويض أو خلط صلاحيات المؤسسة بالفروع والأقسام | اعتماد نموذج صريح للنطاقات قبل إضافة عمليات محمية: membership scope، role assignments، branch/department inheritance، وقواعد precedence |
| **MEDIUM** | لا توجد آلية Audit Log فعلية أو عقد append-only قبل mutations المستقبلية | `PROJECT_SPEC.md:122` يذكر auditability فقط، ولا توجد audit table أو trigger أو server command في Phase 0 | تغييرات العضوية والمؤسسة قد تبدأ دون سجل محكم يثبت actor وtenant وbefore/after؛ كما أن المستخدم العادي لا يملك حاليًا مسارًا مضمونًا لتسجيل كل mutation | تحديد تصميم audit مركزي server/database-side، منع update/delete للمستخدم العادي، وربط mutations الحساسة بالتدقيق قبل إطلاقها |
| **MEDIUM** | لا يوجد guard تلقائي للجداول المستقبلية في exposed schema | `supabase/config.toml:6-9` يعلن `public` و`storage` ضمن API schemas، بينما migration تطبق الضبط على الجداول الثلاثة الحالية فقط | قد يضيف مطور جدولًا جديدًا في `public` وينسى RLS أو grants، فينشأ مسار تعرض غير مقصود | إضافة قاعدة CI أو migration convention تفحص كل exposed table، وضبط default privileges وفق سياسة المشروع، مع اختبار schema-wide قبل Phase 1/أو أول migration لاحقة |
| **LOW** | قراءة المستخدم لعضويته لا تشترط `status = 'active'` | `supabase/migrations/20260824000000_phase_0_foundation.sql:109-116` تسمح بـ `user_id = auth.uid()` دون شرط الحالة، مع أن القراءة عبر عضو المؤسسة تشترط active | قد يرى مستخدم موقوف أو مدعو سجل عضويته؛ لا يتيح ذلك mutation أو cross-tenant access بسبب غياب grants | تحديد ما إذا كانت self-membership visibility مطلوبة، ثم جعل شرط الحالة صريحًا إن لم تكن مطلوبة |
| **LOW** | `slug` فريد بحساسية حالة الأحرف ولا توجد قاعدة تطبيع | `..._foundation.sql:15-18` يستخدم `slug text not null unique` | قد تظهر مؤسستان مثل `Acme` و`acme` وتحدث مشكلات routing أو lookup مستقبلية؛ ليست مشكلة عزل مباشرة | اعتماد lower-case normalization أو `citext`/unique index مناسب قبل بناء URLs وواجهات المؤسسة |
| **INFO** | `service_role` لم يُمنح grant جديدًا ولم يُقيد في migration، وهو متوقع أن يتجاوز RLS | `..._foundation.sql:92-101` يقيد `anon, authenticated` فقط؛ لا يوجد service-role key في `.env.example` | الخطر يعتمد كليًا على إبقاء المفتاح خارج المتصفح والخدمات العامة؛ لا يوجد في Phase 0 مسار frontend يستخدمه | إبقاء service-role/secret server-only، وإضافة فحص secrets وdeployment policy قبل أي server admin endpoint |
| **INFO** | دعم اللغات في Phase 0 ثابت على RTL العربية مع مثال LTR، وليس runtime i18n | `src/app/layout.tsx:15-16` يثبت `lang="ar" dir="rtl"`، و`src/app/page.tsx` يعرض نصًا إنجليزيًا منفصلًا؛ لا توجد i18n provider أو locale routing | لن يكفي ذلك لاحقًا للـ labels/templates/notifications/reports، لكنه لا يخلق ثغرة في shell الحالي | تصميم locale resolution وdirection switching ومفاتيح ترجمة قبل بناء الواجهات متعددة اللغة |
| **INFO** | Tailwind وSupabase client/auth wiring غير منفذين بعد | `package.json:18-29` يثبت dependencies، لكن `next.config.ts` يقتصر على `reactStrictMode` ولا توجد `src/lib/supabase` | Phase 0 shell قابل للبناء، لكنه ليس جاهزًا لمصادقة أو بيانات؛ هذا متوقع من نطاق Phase 0 | تنفيذ ذلك في Phase 1 خلف server/client boundaries مع تحقق claims وعدم استخدام `getSession()` وحده للحماية |

## Tenant Isolation Review

السلسلة المعمارية المعلنة هي `auth.users → organization_memberships → organizations`، مع التزام وثيقة المواصفة بأن كل business record مستقبلي يحمل `organization_id`. الجداول الحالية تحقق أساسًا مناسبًا: `organization_memberships.organization_id` يملك FK إلى `organizations.id` مع `on delete cascade`، و`user_id` يملك FK إلى `auth.users.id`، مع unique constraint على `(organization_id, user_id)`.

بالنسبة إلى User A العضو في Organization A وUser B العضو في Organization B، فإن سياسة `organizations_select_member` تستخدم دالة العضوية الحالية، فلا يرى A إلا A. وسياسة العضويات تسمح للمستخدم برؤية عضويته أو عضويات المؤسسة التي يكون عضوًا فعالًا فيها، ولذلك لا يرى A عضويات B. عدم وجود `insert/update/delete` grants للمستخدمين على `organization_memberships` يمنع إنشاء عضوية أو تعديلها أو حذفها من خلال Data API في هذه المرحلة.

لا توجد جداول business data أو views أو RPCs مكشوفة في Phase 0 يمكن اختبار nested select أو join عليها. لذلك فالعزل الحالي يثبت الجداول الأساسية فقط، وليس بعدُ ضمانًا لكل الوحدات المستقبلية. يجب أن يحمل كل جدول أعمال لاحق `organization_id not null` أو مرجعًا مؤكدًا إلى سجل tenant-scoped، وأن تُراجع joins وviews وStorage policies بنفس المعيار.

## Authentication & Profile Review

العلاقة `profiles.id → auth.users.id` تضمن عدم وجود Profile مستمر بلا Auth User، مع `on delete cascade` عند حذف Auth User. سياسة `profiles_insert_owner` تشترط `auth.uid() = id`، وسياسة التحديث تستخدم كلًا من `USING` و`WITH CHECK`، ما يمنع المستخدم من تحديث صف مستخدم آخر أو إعادة ربط هويته بصف مختلف. لا توجد grants لـ `anon`، ولا يوجد مسار إنشاء Profile يتجاوز RLS في migration الحالية.

لم تُنفذ بعد Supabase server client أو session refresh أو claims verification. لذلك فهذا الجزء **جاهز كعقد قاعدة بيانات** وليس كتدفق Auth قابل للاستخدام. كما أن المواصفة صحيحة في عدم استخدام `user_metadata` كمصدر تفويض؛ يجب الحفاظ على ذلك عند Phase 1.

## Membership Security Review

| السيناريو | النتيجة من الكود الحالي | حالة الإثبات التنفيذي |
|---|---|---|
| User A يرى Organization B | تمنعه `organizations_select_member` | اختبار pgTAP يغطي قراءة A لـ B بشكل غير مباشر في assertion أخيرة، لكن pgTAP غير مشغّل فعليًا |
| User A يرى Memberships B | تمنعه `memberships_select_same_organization` | اختبار pgTAP يغطي A يرى membership A فقط، دون تشغيل فعلي |
| User A ينشئ Membership لنفسه في B | لا توجد `INSERT` grant على جدول العضويات | غير مختبر صراحة في pgTAP |
| User A يضيف User B إلى A | لا توجد `INSERT` grant على جدول العضويات | غير مختبر صراحة في pgTAP |
| User A يعدل Membership أخرى | لا توجد `UPDATE` grant | غير مختبر صراحة في pgTAP |
| User A يحذف Membership | لا توجد `DELETE` grant | غير مختبر صراحة في pgTAP |
| Privilege escalation / takeover / IDOR | لا يوجد مسار تطبيق أو RPC في Phase 0، والمنح الحالية تمنع mutation | لم تُنفذ اختبارات runtime لهذه المسارات |

النتيجة المنطقية الحالية جيدة من جهة grants، لكن الاختبارات المطلوبة لإثباتها ناقصة. لا ينبغي إضافة role-management أو membership-management endpoints قبل تصميم صلاحيات الإدارة وتسجيل audit.

## RLS Review

الجداول الثلاثة تملك `ENABLE ROW LEVEL SECURITY` و`FORCE ROW LEVEL SECURITY` في الأسطر 85-90 من migration. كما أن migration تسحب grants من `anon` و`authenticated` ثم تمنح أقل قدر مطلوب: قراءة المؤسسات والعضويات، وقراءة/إنشاء/تحديث Profiles للمستخدم المصادق عليه.

سياسات SELECT مكتوبة منفصلة للمؤسسات والعضويات والProfiles. وسياسة Profile INSERT تستخدم `WITH CHECK`، وسياسة UPDATE تستخدم `USING` و`WITH CHECK`. لا توجد سياسات DELETE لأن DELETE غير ممنوح للمستخدمين، وهو deny-by-grant مقصود في Phase 0، لكن يجب أن تبقى هذه القاعدة واضحة في كل جدول لاحق.

وجود `FORCE ROW LEVEL SECURITY` لا يغني عن مراجعة `service_role`؛ هذا الدور أو secret key قادر على تجاوز RLS بحسب Supabase، ولذلك يجب ألا يظهر في browser bundle أو `.env.example` أو endpoint عام. لا توجد في الملفات الحالية دالة أو view مكشوفة إضافية.

## SECURITY DEFINER Review

الدالة الوحيدة هي `private.current_user_has_membership(uuid)`. وهي `SECURITY DEFINER`، لكن `search_path` مثبت إلى سلسلة فارغة، وكل مراجع الجدول والهوية مؤهلة (`public.organization_memberships` و`auth.uid()`). كما أن الدالة داخل schema `private` غير المدرج ضمن exposed API schemas في `supabase/config.toml`، وسُحبت صلاحياتها العامة ومنحت `EXECUTE` فقط لـ `authenticated`.

لا تظهر قابلية مباشرة لاستغلال `search_path` أو تمرير اسم جدول/دالة من المستخدم. ومع ذلك، يجب إعادة فحص أي SECURITY DEFINER مستقبلي بنفس الشروط، وإضافة اختبار runtime للدالة عند توفر PostgreSQL.

## Grants Review

| الدور | الوضع الحالي | التقييم |
|---|---|---|
| `anon` | `REVOKE ALL` على الجداول الثلاثة، ولا توجد grants لاحقة | مناسب للبيانات الحساسة الحالية |
| `authenticated` | `SELECT` على organizations/memberships، و`SELECT/INSERT/UPDATE` على profiles فقط | محدود ومتماسك مع Phase 0، وتبقى RLS هي قيد الصفوف |
| `service_role` | لم تُعدّل صلاحياته في هذه migration | متوقع أن يكون إداريًا ويتجاوز RLS؛ يجب إبقاؤه server-only |

لا توجد دلالة على grant زائد في الجداول الحالية. نقطة الحذر هي أن هذا الضبط ليس default guard لكل الجداول المستقبلية، ولذلك وردت نتيجة MEDIUM الخاصة بالـ schema-wide enforcement.

## Database Architecture Review

التصميم الحالي جيد كأساس هوية وtenant root: UUID primary keys، FK إلى `auth.users` و`organizations`، unique membership per organization/user، not-null على مفاتيح العزل، check constraints للـ locale/status، وindexes على `organization_id` و`user_id`. استخدام `on delete cascade` مناسب لتنظيف التبعية، لكنه قرار destructive يحتاج audit/retention policy قبل بيئة Enterprise.

ينبغي قبل إضافة Branches وDepartments أن يحسم التصميم ما إذا كانت العضوية الواحدة تملك عدة scopes أو أن هناك جداول assignment مستقلة. كما يجب تحديد ما إذا كانت المؤسسات soft-deletable، وكيف تُحفظ الوثائق والسجلات عند حذف المؤسسة. `updated_at` موجود في organizations وprofiles لكنه لا يملك trigger ظاهرًا لضمان تحديثه تلقائيًا؛ هذه ملاحظة جودة وليست ثغرة عزل.

## Audit Architecture Review

المواصفة تطلب actor وorganization وaction وtarget وtime وmetadata، لكنها لا تنشئ جدولًا أو trigger أو command append-only في Phase 0. لذلك لا يوجد حاليًا دليل أن Audit Log المستقبلي سيكون مقاومًا للتلاعب من المستخدم العادي.

قبل mutations الخاصة بالمؤسسة والعضوية، يلزم قرار معماري: سجل tenant-scoped أو سجل مركزي محمي، actor من `auth.uid()`، resource/resource_id، before/after أو diff، request metadata عند الحاجة، ومنع UPDATE/DELETE للمستخدمين العاديين. يجب أن يتم التسجيل في transaction واحدة مع mutation أو عبر آلية موثوقة لا تسمح بنجاح العملية دون أثر تدقيقي.

## Roles & Permissions Readiness

العقد الحالي يحتوي `roles` و`permissions` كمصفوفات strings في `OrganizationContext`، وتتحقق الدالة `hasPermission` من تطابق `organizationId` ووجود permission. هذا أفضل من hard-coded UI checks، لكنه ليس نموذج صلاحيات مكتملًا: لا توجد role tables، permission catalog، assignment scopes، deny rules، أو inheritance.

لذلك يمكن توسيعه إلى organization-level وbranch-level وdepartment-level roles، لكن يجب أولًا تعريف scope model وprecedence وعدم اعتبار `OrganizationContext` الحالي مصدر حقيقة. مصدر الحقيقة يجب أن يكون server-side membership/role lookup محميًا بـ RLS، مع cache/invalidation واضحين.

## Module Architecture Review

`organizations.enabled_modules` هو JSONB داخل tenant root، ما يتيح تفعيل HR/Finance/GED لكل مؤسسة على حدة. لكنه لا يفرض schema للوحدات ولا يضمن أن feature flag وحده يمنح صلاحية. هذا مقبول كخيار إعداد أولي بشرط أن يكون module enablement قرارًا server-authorized وأن يبقى كل module خلف permission وRLS مستقلين.

لا توجد وحدات أعمال في Phase 0، ولا توجد بيانات أو routes تخلط بين المؤسسات. قبل إضافة أي module يجب تعريف migration مستقلة، tenant key، permissions، audit events، وtests خاصة بالـ enabled/disabled behavior.

## i18n / RTL Review

الواجهة الجذرية تثبت `lang="ar" dir="rtl"`، ويوجد مثال إنجليزي صريح `lang="en" dir="ltr"` في الصفحة. هذا يثبت baseline بصريًا، لكنه لا يثبت locale negotiation أو الفرنسية أو ترجمة notifications/templates/documents/reports. لا توجد بنية ترجمة أو مفاتيح runtime.

لا توجد مشكلة أمنية مباشرة، لكن القرار المعماري الناقص هو فصل locale عن tenant data، وتحديد fallback، واتجاه المستندات والقوالب، وعدم إدخال نصوص مترجمة داخل domain logic.

## Frontend Foundation Review

TypeScript strict مفعّل في `tsconfig.json:11` مع `noEmit` وmodule resolution مناسب، و`npm run build` ينجح. Root layout صحيح كصفحة RTL ثابتة، وNext.js shell لا يحتوي على data access أو client secrets.

لكن لا يوجد بعد auth/session provider، ولا `src/lib/supabase`، ولا server/client separation فعلي، ولا `error.tsx` أو `loading.tsx` أو security headers. هذه ليست عيوبًا في shell غير الوظيفي نفسه، لكنها تعني أن Phase 1 يجب أن تبدأ ببناء حدود الخادم لا بإضافة شاشات تستدعي Supabase من العميل مباشرة.

## Test Coverage Review

الاختبارات المحلية الثمانية ناجحة، لكنها اختبارات نصية/هيكلية: تقرأ SQL وTypeScript وتقارن strings، ولا تنفذ database policies أو authorization code. لذلك لا تثبت وحدها cross-tenant isolation.

اختبار pgTAP يحتوي على حالات مفيدة: anon denial، organization SELECT، membership SELECT، organization creation denial، profile self-insert، cross-profile insert/update، self-update، profile delete denial، وcross-tenant organization read. لكنه يفتقد explicit membership INSERT/UPDATE/DELETE escalation tests، ولا يغطي views/RPCs/storage/nested joins، كما أن `plan(11)` لا يطابق عدد assertions الفعلي.

وفقًا لذلك، التغطية الحالية **جزئية وليست بوابة أمن runtime**. لم تتم إضافة أي اختبار كما طلبت تعليمات التدقيق.

## Phase 1 Readiness

الأساس مناسب للبدء النظري في Auth/Profiles/Organizations، لكنه غير جاهز بعد لفتح Phase 1 دون تغييرات مراجعة. السبب ليس وجود exposure حالي، بل أن دليل الاختبار التنفيذي غير مكتمل، ونموذج النطاق المؤسسي المستقبلي غير مثبت، ولا توجد audit boundary للمutations، ولا guard يمنع exposed tables غير المحمية.

## BLOCKERS BEFORE PHASE 1

1. **إغلاق عدم تطابق pgTAP plan:** يجب معالجة `plan(11)` مقابل 10 assertions، ثم تشغيل الاختبار فعليًا في PostgreSQL/Supabase. لا يُقبل الاعتماد على الاختبارات النصية كبديل.

2. **توفير تنفيذ قاعدة بيانات آمن للتحقق:** يجب تشغيل migration واختبارات pgTAP في CI أو بيئة محلية مجهزة، دون الاتصال بـ Production، وحفظ النتيجة في مراجعة لاحقة.

3. **اعتماد نموذج scope للتفويض قبل بناء mutations:** يجب حسم branch/department membership وrole assignment وpermission precedence قبل إضافة endpoints تغيّر المؤسسات أو العضويات.

4. **اعتماد Audit Log boundary قبل mutations الحساسة:** يجب تحديد آلية append-only server/database-side وتسجيل actor/tenant/action/resource/before/after قبل إطلاق عمليات إدارة المؤسسة أو العضوية.

5. **إضافة guard للجداول exposed المستقبلية:** يجب فرض RLS وgrants صريحة لكل جدول جديد عبر CI أو اختبار schema-wide قبل قبول Phase 1 migrations.

## RECOMMENDED CHANGES

يوصى بإضافة فحوص static وruntime تمنع استخدام service-role في client code، وبإضافة schema convention واضحة لـ `organization_id` وtenant-scoped foreign keys. كما يوصى بتحديد تطبيع `organizations.slug`، سياسة soft delete/retention، trigger لـ `updated_at`، وتصميم locale runtime قبل بناء الصفحات متعددة اللغة.

ينبغي أن يُنفذ Supabase client الخادمي في Phase 1 لكل request مع تحقق claims، وأن يبقى browser client محصورًا في publishable key. كما ينبغي إنشاء error/loading boundaries ومسار واضح لفصل Server Components وClient Components قبل استدعاء بيانات مؤسسية.

## VERIFIED SAFE

| المجال | ما تم التحقق منه |
|---|---|
| Git | الفرع الحالي `main`، وWorking Tree نظيف ومتزامن مع `origin/main` قبل إنشاء هذا التقرير؛ آخر commit تنفيذي `936fc40` |
| Tenant root | `organizations` يملك UUID PK وslug unique وlocale check وtimestamps |
| Membership FK | العضوية مرتبطة بـ organizations وauth.users مع unique `(organization_id, user_id)` وindexes مناسبة |
| RLS | الجداول الثلاثة تملك `ENABLE` و`FORCE ROW LEVEL SECURITY` |
| Anonymous access | لا توجد grants لـ `anon` على الجداول الثلاثة |
| Authenticated grants | grants محدودة إلى SELECT organizations/memberships وSELECT/INSERT/UPDATE profiles |
| Profile ownership | `USING` و`WITH CHECK` يستخدمان `(select auth.uid()) = id` |
| SECURITY DEFINER | الدالة الخاصة تثبت `search_path = ''` وتستخدم schema-qualified names، ولا توجد دالة أخرى |
| Secrets | لا توجد قيم API أو service-role keys في الملفات المفحوصة، و`.env.example` يحتوي متغيرات عامة فارغة فقط |
| Build | `npm test`: 8/8، `npx tsc --noEmit`: نجح، `npm run build`: نجح |
| Git hygiene | `git diff --check`: نجح قبل إنشاء هذا التقرير |
| Production safety | لم تُطبق migration على Supabase Production ولم تُنشأ أي وحدة أعمال أو بيانات seed خلال هذه المراجعة |

## Git Record

هذا الملف هو **التغيير الوحيد المسموح به في مهمة التدقيق**. لا يتضمن التقرير إصلاحات أو تعديلات على الكود أو قاعدة البيانات أو الاختبارات القائمة. بعد إنشاء التقرير سيُنفذ `git diff --check` و`git status`، ويُسمح بإنشاء commit التقرير فقط بالرسالة:

```text
docs: add phase 0 security review
```

## References

[1]: https://supabase.com/docs/guides/database/postgres/row-level-security "Supabase — Row Level Security"
[2]: https://supabase.com/docs/guides/auth/server-side/creating-a-client "Supabase — Creating a Supabase client for SSR"
[3]: https://nextjs.org/docs/app/getting-started/project-structure "Next.js — Project structure and organization"
