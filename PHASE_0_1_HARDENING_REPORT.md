# Phase 0.1 — Security Hardening & Blocker Closure Report

## Changes Made

أُغلقت حواجز Phase 0.1 دون بدء Phase 1، ودون إنشاء أي Business Module، ودون تطبيق Migration على Supabase Production. التغيير الوحيد المسموح به لهذه المهمة هو commit واحد بعنوان `feat: harden phase 0 foundation security`.

تم تصحيح `supabase/tests/phase_0_rls.sql` من `plan(11)` إلى `plan(16)` بعد عدّ assertions الفعلية، ثم أضيفت حالات runtime تغطي منع self-assignment إلى مؤسسة أخرى، ومنع إضافة مستخدم آخر إلى مؤسسة، ومنع تعديل أو حذف membership، ومنع تعديل أو حذف مؤسسة أخرى. بقيت fixtures داخل transaction وتنتهي بـ `rollback`.

تم تحديث عقد `PROJECT_SPEC.md` ليحدد العلاقة `Organization → Branch → Department → Membership → Role Assignment`، ويفصل بين Role وPermission وAssignment وScope. يدعم العقد مؤسسة كاملة، وفرعًا واحدًا أو عدة فروع عبر assignments متعددة، وقسمًا محددًا، مع اشتراط ارتباط كل scope بـ `organization_id` وعدم اعتبار organization id القادم من المتصفح مصدر حقيقة.

تم تحديث عقود TypeScript في `src/lib/tenancy/types.ts` و`src/lib/authz/authorization.ts` لإظهار Organization/Branch/Department scopes وتقييم permission داخل scope assignment. هذا contract قابل للتوسع فقط، وليس نظام Roles أو UI أو Business Module.

تم توثيق Audit Log boundary داخل `PROJECT_SPEC.md` مع `actor_user_id` و`organization_id` و`action` و`resource` و`resource_id` و`before` و`after` و`occurred_at` و`correlation_id` و`request_metadata`. التصميم append-oriented، ولا يمنح أدوار التطبيق العادية `INSERT/UPDATE/DELETE` مباشرًا، ولا يعتمد على إخفاء أزرار الواجهة.

تم إنشاء `scripts/check-exposed-schema.mjs` وربطه بالأمر `npm run security:check-schema`. يفحص كل جدول يُنشأ داخل exposed schema معلنة في `supabase/config.toml`، ويفشل إذا غاب `ENABLE ROW LEVEL SECURITY` أو `FORCE ROW LEVEL SECURITY` أو policy صريحة أو `REVOKE ALL` عن `anon, authenticated`، كما يرفض anonymous table grants.

تم إنشاء `.github/workflows/database-tests.yml` ليشغل فحص العقد واختبارات قاعدة البيانات على GitHub-hosted runner فقط. workflow يثبت Supabase CLI، يبدأ Supabase محليًا، يطبق migrations محليًا، ثم يشغل pgTAP. لا يستخدم Production ولا يحتاج أسرارًا.

## Security Verification

| المجال | نتيجة إعادة المراجعة |
|---|---|
| Tenant isolation | العقد وRLS ما زالا يفرضان organization boundary، مع إضافة scope contract للفروع والأقسام |
| Cross-tenant SELECT | مغطى في pgTAP، ونجح runtime عبر CI |
| Cross-tenant INSERT | membership self-assignment وmembership takeover مرفوضان، ونجحا runtime عبر CI |
| Cross-tenant UPDATE | membership وorganization cross-tenant updates مرفوضة، ونجحت runtime عبر CI |
| Cross-tenant DELETE | membership وorganization/profile deletes غير المصرح بها مرفوضة، ونجحت runtime عبر CI |
| Profile ownership | self insert/update مسموح، وcross-user insert/update مرفوض |
| SECURITY DEFINER | `search_path = ''`، schema-qualified names، schema private، ولا توجد دالة جديدة مكشوفة |
| Grants | لا توجد anonymous table grants، وauthenticated grants محدودة، وservice-role لم يُستخدم في الواجهة |
| Exposed-schema guard | نجح محليًا، وأضيف إلى CI ليمنع regression مستقبلية |
| Production safety | لم تُطبق أي migration على Supabase Production |

## Database Test Results

تم تشغيل الاختبارات الفعلية في GitHub Actions عبر run رقم `32743535607`:

| Job | النتيجة |
|---|---|
| `security-contract` | Success |
| `database-tests` | Success |
| Supabase CLI | تم تثبيته داخل runner بواسطة `supabase/setup-cli@v3` |
| Local database | بدأ بنجاح، وطُبقت migration Phase 0 بنجاح |
| pgTAP | `Files=1, Tests=16, Result: PASS` |
| Production database | لم تُلمس |

كما نجحت الفحوصات المحلية بعد التغيير:

| الأمر | النتيجة |
|---|---|
| `npm test` | 9/9 ناجحة |
| `npm run security:check-schema` | ناجح لثلاثة جداول exposed |
| `npx tsc --noEmit` | ناجح |
| `npm run build` | ناجح |
| `git diff --check` | ناجح |

## Architecture Decisions

أصبح scope جزءًا صريحًا من عقد التفويض، وليس permission string وحده. يمنح Organization scope تغطية المؤسسة، ويمنح Branch scope تغطية الفرع وفروعه التابعة منطقيًا، ويمنح Department scope تغطية القسم داخل الفرع المحدد. تسمح assignments متعددة للمستخدم الواحد بتمثيل أكثر من نطاق، مثل HR Manager في قسم محدد وFinance Auditor على جميع الفروع داخل المؤسسة نفسها.

لم تُنشأ جداول Branches أو Departments أو Roles أو Role Assignments في Phase 0. عند تنفيذها، يجب أن ترتبط كل سجلاتها بالمؤسسة، وأن تمنع العلاقات المركبة عبور tenant boundary، وأن تُستمد الصلاحية من server-side membership lookup، ثم تعيد RLS التحقق على مستوى الصفوف.

Audit Log سيكون boundary محميًا لا يمكن للمستخدم العادي تنفيذ `UPDATE audit_logs` أو `DELETE FROM audit_logs` عليه. التنفيذ المستقبلي يجب أن يكون server/database-side، append-oriented، مرتبطًا بالـ tenant والـ correlation ID، وداخل نفس transaction مع mutation الحساسة أو عبر آلية موثوقة تمنع نجاح mutation بلا أثر تدقيقي.

الـ exposed-schema guard هو فحص static لا يدّعي أنه بديل عن runtime database tests. لذلك يجتمع في CI مع `supabase db start` و`supabase test db`، وهو النمط الموصى به في وثائق Supabase لتشغيل اختبارات قاعدة البيانات داخل GitHub Actions.[1]

## Remaining Findings

لم تعد هناك Blockers أمنية أو معمارية تمنع فتح Phase 1 ضمن النطاق الذي تمت مراجعته. تبقى التحسينات التالية غير مانعة:

| Severity | Finding | القرار |
|---|---|---|
| LOW | `organization_memberships` تسمح للمستخدم برؤية صف عضويته حتى لو كان `status` غير active | يُحسم في Phase 1 قبل بناء شاشة العضويات |
| LOW | `organizations.slug` حساس لحالة الأحرف | اعتماد normalization قبل بناء routing عام |
| INFO | `updated_at` لا يملك trigger ظاهرًا | إضافة trigger أو تحديث server-side بشكل موحد |
| INFO | i18n runtime وlocale routing غير منفذين | يبقيان ضمن بداية Phase 1 قبل بناء الواجهات متعددة اللغة |
| INFO | Supabase clients وAuth flow غير منفذين | يُنفذان في Phase 1 مع claims verification وفصل server/client |

## Phase 1 Gate

> **PASS**

أُغلقت الحواجز الخمسة المطلوبة فعليًا: تم تصحيح pgTAP count، وتم تشغيل 16 اختبار قاعدة بيانات حقيقيًا في CI مع نجاح كامل، وثُبت Organization/Branch/Department/Role Scope contract، ووُثق Audit Log security boundary، وأضيف exposed-schema RLS/grants guard يعمل محليًا وفي CI.

بناءً على ذلك، أصبحت Phase 1 **مسموحة من منظور بوابة Phase 0.1**، لكن لن يبدأ تنفيذها تلقائيًا في هذه المهمة. يلزم أمر مستقل لاحق لبدء Phase 1.

## Git Record

تم إنشاء commit واحد فقط لهذه المهمة بالرسالة المطلوبة:

```text
feat: harden phase 0 foundation security
```

سيُذكر hash النهائي وحالة Working Tree في التسليم الخارجي بعد الرفع إلى GitHub. لم يتم إنشاء commit آخر، ولم يتم بدء Phase 1، ولم تُطبق أي Migration على Production.

## References

[1]: https://supabase.com/docs/guides/deployment/ci/testing "Supabase — Automated testing using GitHub Actions"
[2]: https://github.com/supabase/setup-cli "Supabase — setup-cli GitHub Action"
[3]: https://supabase.com/docs/guides/database/postgres/row-level-security "Supabase — Row Level Security"
