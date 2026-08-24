# Enterprise Automation Platform

منصة SaaS متعددة المؤسسات لإدارة الأتمتة المؤسسية، مبنية لتدعم العربية RTL والفرنسية والإنجليزية LTR، مع عزل البيانات عبر PostgreSQL RLS وتفويض خادمي.

## حالة المشروع

المستودع في **Phase 0: Foundation & Security Contract**. هذه المرحلة تثبت المواصفة، حدود العزل، migration أولية، واختبارات العقد. لم تُنفذ بعد واجهات المستخدم أو Auth flow أو وحدات الطلبات والوثائق وسير العمل، ولا توجد بيانات تجريبية.

اقرأ [PROJECT_SPEC.md](./PROJECT_SPEC.md) قبل أي تنفيذ لاحق.

## متطلبات البيئة

يتطلب التشغيل المحلي Node.js `>=22.13.0`. لتشغيل اختبارات العقد المحلية:

```bash
npm test
npm run security:check-schema
```

يفحص `security:check-schema` كل جدول يُكتشف في migrations داخل exposed schemas المعلنة في `supabase/config.toml`، ويفشل إذا غابت RLS أو Force RLS أو policy أو revoke صريح عن `anon, authenticated`. لا يغني هذا الفحص النصي عن اختبار قاعدة البيانات الفعلي.

لاختبارات قاعدة البيانات الحقيقية باستخدام pgTAP، يجب تثبيت Supabase CLI وتشغيل بيئة PostgreSQL محلية أو CI مجهزة، ثم تنفيذ:

```bash
npm run test:pg
```

يوفر `.github/workflows/database-tests.yml` تشغيلًا آمنًا على GitHub-hosted runner: يثبت Supabase CLI، يبدأ قاعدة محلية، ثم يشغل `supabase test db`. لا يستخدم هذا الـ workflow Supabase Production ولا يحتاج مفاتيح أو أسرار.

في بيئة التطوير، انسخ `.env.example` إلى `.env.local` وضع **Supabase URL** و**publishable key** فقط. لا تضع service-role key أو secret key في الواجهة أو في Git.

## بنية Phase 0

| المسار | الغرض |
|---|---|
| `PROJECT_SPEC.md` | المرجع التنفيذي ونطاق المراحل وحواجز الأمان |
| `supabase/migrations/` | migration SQL موثقة وقابلة للتكرار |
| `supabase/tests/` | اختبارات pgTAP لعزل المؤسسات والسياسات |
| `src/lib/tenancy/` | عقود سياق المؤسسة |
| `src/lib/authz/` | عقد التفويض الخادمي القابل للاختبار |
| `tests/` | اختبارات عقد محلية سريعة لا تتطلب خدمات خارجية |

## سياسة التغيير

كل تغيير في schema أو grants أو RLS يجب أن يكون migration جديدة غير معدلة بعد تطبيقها، مع اختبار policy في التغيير نفسه. لا يُسمح بإضافة بيانات seed إلى migration الإنتاجية، ولا بتجاوز RLS لإخفاء أخطاء التطبيق.

## Phase 1A Foundation Runtime

يضيف Phase 1A طبقات التشغيل الأساسية فقط: Supabase Auth عبر SSR cookies، Profile bootstrap، organization onboarding عبر RPC خادمي، membership lifecycle، branches، departments، platform roles وpermissions وscoped assignments، tenant context، authorization، platform shell، وlocale routing للغات `ar` و`fr` و`en`.

المسارات المتاحة هي `/[locale]/login` و`/[locale]/onboarding/organization` و`/[locale]/platform` مع صفحات Foundation للمؤسسة والفروع والأقسام والأعضاء والإعدادات. لا يحتوي هذا الإصدار على HR أو Finance أو Sales أو Procurement أو Inventory أو GED أو Correspondence أو Workflow أو Requests أو AI أو Reports.

تحتاج بيئة التشغيل إلى `NEXT_PUBLIC_SUPABASE_URL` و`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` فقط في التطبيق. لا يستخدم المتصفح `service_role` key، ولا يعتمد تبديل المؤسسة أو الفرع على `localStorage` كمصدر أمان؛ يعاد التحقق server-side وتُحفظ preference في cookies محمية.

قبل تفعيل أي بيئة مشتركة، شغّل migration Phase 1A واختبارات pgTAP في بيئة محلية أو CI فقط. لا تُطبّق migration على Production ضمن هذه المرحلة.
