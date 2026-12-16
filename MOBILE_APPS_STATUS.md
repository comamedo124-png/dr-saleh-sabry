# تطبيقات DR saleh sabry — حالة التنفيذ

تم إنشاء هيكلين Flutter مستقلين: `customer_app` و`staff_app`. كلاهما يستخدم Supabase Auth وPostgREST وStorage.

قاعدة البيانات التي تم فحصها: profiles, medicine_categories, medicines, inventory_batches, orders, order_items, prescriptions, prescription_reviews. الجداول موجودة لكن عدد السجلات صفر وقت الفحص.

مطلوب قبل التشغيل: إضافة publishable key عبر dart-define، إعداد bucket خاص باسم `prescriptions` وسياسات Storage المناسبة، ثم اختبار RLS بحساب عميل وحساب موظف. لا يوجد Flutter/Dart SDK في بيئة البناء الحالية، لذلك لم يتم توليد APK أو إجراء `flutter analyze` بعد.

ملاحظات تنفيذية: تطبيق العميل يعرض الأدوية والطلبات ويرفع صورة الروشتة. تطبيق الموظف يعرض الأدوية والدفعات والطلبات ويراجع الروشتات. شاشة إنشاء الطلب وإضافة دفعات المخزون تحتاج إكمال سير العمل واختباره قبل الإصدار الإنتاجي.
