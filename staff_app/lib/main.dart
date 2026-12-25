import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';

const supabaseUrl = String.fromEnvironment('SUPABASE_URL');
const supabaseKey = String.fromEnvironment('SUPABASE_PUBLISHABLE_KEY');
const backendApiUrl = String.fromEnvironment('BACKEND_API_URL');
final db = Supabase.instance.client;
final money = NumberFormat.currency(locale: 'ar_EG', symbol: 'ج.م ');

class BackendApi {
  static Future<dynamic> _request(
    String path, {
    Map<String, Object?>? body,
    String method = 'GET',
  }) async {
    final baseUrl = backendApiUrl.trim().replaceAll(RegExp(r'/+$'), '');
    if (baseUrl.isEmpty) throw Exception('عنوان Backend API غير مضبوط عند بناء التطبيق.');
    final token = db.auth.currentSession?.accessToken;
    if (token == null || token.isEmpty) throw Exception('انتهت جلسة الدخول؛ سجّل الدخول مجددًا.');
    final uri = Uri.parse('$baseUrl/$path');
    final headers = {
      'Accept': 'application/json',
      'Authorization': 'Bearer $token',
      if (body != null) 'Content-Type': 'application/json',
    };
    final requestBody = body == null ? null : jsonEncode(body);
    final response = switch (method) {
      'GET' => await http.get(uri, headers: headers),
      'POST' => await http.post(uri, headers: headers, body: requestBody),
      'PATCH' => await http.patch(uri, headers: headers, body: requestBody),
      _ => throw ArgumentError.value(method, 'method', 'Unsupported API method'),
    };
    dynamic decoded;
    if (response.body.isNotEmpty) {
      try {
        decoded = jsonDecode(response.body);
      } on FormatException {
        throw Exception('استجابة غير صالحة من خدمة المخزون.');
      }
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      final message = decoded is Map && decoded['message'] is String
          ? decoded['message'] as String
          : 'فشل الطلب إلى خدمة المخزون (${response.statusCode}).';
      throw Exception(message);
    }
    return decoded;
  }

  static Future<List<Map<String, dynamic>>> getList(String path) async {
    final result = await _request(path);
    if (result is! List) throw const FormatException('استجابة قائمة غير صالحة من خدمة المخزون.');
    return result.map((row) => Map<String, dynamic>.from(row as Map)).toList();
  }

  static Future<Map<String, dynamic>> getMap(String path) async {
    final result = await _request(path);
    if (result is! Map) throw const FormatException('استجابة غير صالحة من خدمة المخزون.');
    return Map<String, dynamic>.from(result);
  }

  static Future<Map<String, dynamic>> post(String path, Map<String, Object?> body) async {
    final result = await _request(path, body: body);
    if (result is! Map) throw const FormatException('استجابة غير صالحة من خدمة المخزون.');
    return Map<String, dynamic>.from(result);
  }

  static Future<Map<String, dynamic>> patch(String path, Map<String, Object?> body) async {
    final result = await _request(path, body: body, method: 'PATCH');
    if (result is! Map) throw const FormatException('استجابة غير صالحة من خدمة الإدارة.');
    return Map<String, dynamic>.from(result);
  }
}

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  if (supabaseUrl.isEmpty || supabaseKey.isEmpty) {
    runApp(const ConfigErrorApp()); return;
  }
  await Supabase.initialize(url: supabaseUrl, publishableKey: supabaseKey);
  runApp(const PharmacyApp());
}

class ConfigErrorApp extends StatelessWidget {
  const ConfigErrorApp({super.key});
  @override Widget build(BuildContext context) => const MaterialApp(home: Scaffold(body: Center(child: Padding(padding: EdgeInsets.all(24), child: Text('أضف SUPABASE_URL و SUPABASE_PUBLISHABLE_KEY عند البناء.')))));
}

class PharmacyApp extends StatelessWidget {
  const PharmacyApp({super.key});
  @override Widget build(BuildContext context) => MaterialApp(title: 'DR saleh sabry', debugShowCheckedModeBanner: false, theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xff087e72)), useMaterial3: true, fontFamily: 'Roboto'), home: const AuthGate());
}

class AuthGate extends StatelessWidget {
  const AuthGate({super.key});
  @override
  Widget build(BuildContext context) => StreamBuilder<AuthState>(
        stream: db.auth.onAuthStateChange,
        builder: (_, __) {
          final user = db.auth.currentUser;
          return user == null
              ? const LoginPage()
              : StaffAccessGate(userId: user.id);
        },
      );
}

class StaffAccessGate extends StatefulWidget {
  const StaffAccessGate({required this.userId, super.key});

  final String userId;

  @override
  State<StaffAccessGate> createState() => _StaffAccessGateState();
}

class _StaffAccessGateState extends State<StaffAccessGate> {
  late Future<String?> role;

  @override
  void initState() {
    super.initState();
    role = loadRole();
  }

  Future<String?> loadRole() async {
    final profile = await db
        .from('profiles')
        .select('role')
        .eq('id', widget.userId)
        .maybeSingle();
    return profile?['role'] as String?;
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<String?>(
        future: role,
        builder: (context, snapshot) {
          if (snapshot.hasError) {
            return AccessMessage(
              message: 'تعذر التحقق من صلاحيات الحساب: ${snapshot.error}',
              onSignOut: () => db.auth.signOut(),
            );
          }
          if (!snapshot.hasData) {
            return const Scaffold(
              body: Center(child: CircularProgressIndicator()),
            );
          }
          if (snapshot.data == 'admin' || snapshot.data == 'pharmacist') {
            return const HomePage();
          }
          return AccessMessage(
            message: 'هذا التطبيق مخصص لحسابات الإدارة والصيادلة فقط.',
            onSignOut: () => db.auth.signOut(),
          );
        },
      );
}

class AccessMessage extends StatelessWidget {
  const AccessMessage({
    required this.message,
    required this.onSignOut,
    super.key,
  });

  final String message;
  final VoidCallback onSignOut;

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(message, textAlign: TextAlign.center),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: onSignOut,
                  child: const Text('تسجيل الخروج'),
                ),
              ],
            ),
          ),
        ),
      );
}

class LoginPage extends StatefulWidget { const LoginPage({super.key}); @override State<LoginPage> createState()=>_LoginPageState(); }
class _LoginPageState extends State<LoginPage> {
 final email=TextEditingController(), password=TextEditingController(); bool busy=false;
 @override
 void dispose() {
   email.dispose();
   password.dispose();
   super.dispose();
 }
 Future<void> submit() async {
   setState(()=>busy=true);
   try {
     await db.auth.signInWithPassword(email:email.text.trim(),password:password.text);
   } on AuthException catch(e) {
     if(mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content:Text(e.message)));
   } catch(e) {
     if(mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content:Text('تعذر تسجيل الدخول: $e')));
   } finally {
     if(mounted)setState(()=>busy=false);
   }
 }
 @override Widget build(BuildContext context)=>Scaffold(body:Center(child:ConstrainedBox(constraints:const BoxConstraints(maxWidth:420),child:Padding(padding:const EdgeInsets.all(24),child:Column(mainAxisSize:MainAxisSize.min,children:[const Icon(Icons.local_pharmacy,size:64,color:Color(0xff087e72)),const SizedBox(height:12),const Text('DR saleh sabry',style:TextStyle(fontSize:25,fontWeight:FontWeight.bold)),TextField(controller:email,decoration:const InputDecoration(labelText:'البريد الإلكتروني')),TextField(controller:password,obscureText:true,decoration:const InputDecoration(labelText:'كلمة المرور')),const SizedBox(height:18),FilledButton(onPressed:busy?null:submit,child:Text(busy?'جارٍ التنفيذ...':'تسجيل الدخول')),const Text('لإنشاء أو تفعيل حساب موظف، تواصل مع إدارة الصيدلية.'))])))));
}

class HomePage extends StatefulWidget { const HomePage({super.key}); @override State<HomePage> createState()=>_HomePageState(); }
class _HomePageState extends State<HomePage> {
  int tab = 0;

  @override
  Widget build(BuildContext context) {
    const pages = [CatalogPage(), InventoryPage(), OrdersPage(), PrescriptionsPage()];
    const labels = ['الأدوية', 'المخزون', 'الطلبات', 'الروشتات'];
    const icons = [Icons.medication, Icons.inventory_2, Icons.receipt_long, Icons.fact_check];
    return Scaffold(
      appBar: AppBar(
        title: const Text('DR saleh sabry'),
        actions: [IconButton(onPressed: () => db.auth.signOut(), icon: const Icon(Icons.logout))],
      ),
      body: pages[tab],
      bottomNavigationBar: NavigationBar(
        selectedIndex: tab,
        onDestinationSelected: (value) => setState(() => tab = value),
        destinations: List.generate(
          labels.length,
          (index) => NavigationDestination(icon: Icon(icons[index]), label: labels[index]),
        ),
      ),
    );
  }
}

class CatalogPage extends StatefulWidget {
  const CatalogPage({super.key});
  @override
  State<CatalogPage> createState() => _CatalogPageState();
}

class _CatalogPageState extends State<CatalogPage> {
  Future<List<Map<String, dynamic>>> load() async {
    final response = await BackendApi.getMap('products?limit=100');
    return List<Map<String, dynamic>>.from(response['data'] as List);
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<List<Map<String, dynamic>>>(
        future: load(),
        builder: (context, snapshot) {
          if (snapshot.hasError) {
            return Center(child: Text('تعذر تحميل الكتالوج: ${snapshot.error}'));
          }
          if (!snapshot.hasData) return const Center(child: CircularProgressIndicator());
          final products = snapshot.data!;
          if (products.isEmpty) return const Center(child: Text('لا توجد منتجات في الكتالوج'));
          return RefreshIndicator(
            onRefresh: () async => setState(() {}),
            child: ListView.builder(
              itemCount: products.length,
              itemBuilder: (context, index) {
                final product = products[index];
                final batches = List<Map<String, dynamic>>.from(product['batches'] as List);
                final quantity = batches.fold<int>(
                  0,
                  (total, batch) => total + ((batch['quantityAvailable'] as num?)?.toInt() ?? 0),
                );
                final prices = batches
                    .map((batch) => double.tryParse('${batch['sellingPrice']}'))
                    .whereType<double>()
                    .toList();
                return ListTile(
                  leading: const CircleAvatar(child: Icon(Icons.medication)),
                  title: Text(product['nameAr']?.toString() ?? ''),
                  subtitle: Text('${product['nameEn'] ?? ''}\nالرصيد: $quantity'),
                  isThreeLine: true,
                  trailing: Text(
                    prices.isEmpty
                        ? 'غير متاح'
                        : money.format(prices.reduce((left, right) => left < right ? left : right)),
                  ),
                );
              },
            ),
          );
        },
      );
}

class InventoryPage extends StatefulWidget {
  const InventoryPage({super.key});
  @override
  State<InventoryPage> createState() => _InventoryPageState();
}

class _InventoryPageState extends State<InventoryPage> {
  bool busy = false;

  Future<List<Map<String, dynamic>>> load() => BackendApi.getList('inventory/batches');

  void showMessage(String message) {
    if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
  }

  Future<String?> scanBarcode() {
    final manualBarcode = TextEditingController();
    var found = false;
    return showDialog<String>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('مسح باركود المنتج'),
        content: SizedBox(
          width: 420,
          height: 420,
          child: Column(
            children: [
              Expanded(
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(12),
                  child: MobileScanner(
                    onDetect: (capture) {
                      if (found) return;
                      for (final barcode in capture.barcodes) {
                        final value = barcode.rawValue?.trim();
                        if (value != null && value.isNotEmpty) {
                          found = true;
                          if (dialogContext.mounted) Navigator.of(dialogContext).pop(value);
                          break;
                        }
                      }
                    },
                  ),
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: manualBarcode,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'أو اكتب الباركود يدويًا',
                  border: OutlineInputBorder(),
                ),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: const Text('إلغاء'),
          ),
          FilledButton(
            onPressed: () {
              final value = manualBarcode.text.trim();
              if (value.isNotEmpty) Navigator.of(dialogContext).pop(value);
            },
            child: const Text('بحث'),
          ),
        ],
      ),
    ).whenComplete(manualBarcode.dispose);
  }

  Future<void> runBarcodeFlow({required bool stockCount}) async {
    final barcode = await scanBarcode();
    if (barcode == null || barcode.isEmpty || !mounted) return;
    setState(() => busy = true);
    try {
      final encodedBarcode = Uri.encodeComponent(barcode);
      final result = await BackendApi.getMap('catalog/barcodes/$encodedBarcode');
      final catalogProduct = Map<String, dynamic>.from(result['catalogProduct'] as Map);
      var localProduct = catalogProduct['medicine'];
      if (localProduct == null) {
        localProduct = await BackendApi.post(
          'catalog/barcodes/$encodedBarcode/link',
          const {},
        );
      }
      final product = Map<String, dynamic>.from(localProduct as Map);
      if (stockCount) {
        await countBatch(barcode, product);
      } else {
        await receiveBatch(catalogProduct, product);
      }
      if (mounted) setState(() {});
    } catch (error) {
      showMessage('تعذر تنفيذ عملية الباركود: $error');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> receiveBatch(
    Map<String, dynamic> catalogProduct,
    Map<String, dynamic> product,
  ) async {
    final batchNumber = TextEditingController();
    final expiryDate = TextEditingController();
    final purchasePrice = TextEditingController();
    final officialPrice = catalogProduct['officialRetailPrice'];
    final sellingPrice = TextEditingController(
      text: officialPrice == null ? '' : '$officialPrice',
    );
    final quantity = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text('استلام ${catalogProduct['nameAr'] ?? 'منتج'}'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: batchNumber,
                decoration: const InputDecoration(labelText: 'رقم التشغيلة'),
              ),
              TextField(
                controller: expiryDate,
                keyboardType: TextInputType.datetime,
                decoration: const InputDecoration(
                  labelText: 'الصلاحية (YYYY-MM-DD)',
                ),
              ),
              TextField(
                controller: purchasePrice,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                decoration: const InputDecoration(labelText: 'سعر الشراء'),
              ),
              TextField(
                controller: sellingPrice,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                decoration: InputDecoration(
                  labelText: officialPrice == null
                      ? 'سعر البيع'
                      : 'سعر البيع (السعر الرسمي المسجل: $officialPrice)',
                ),
              ),
              TextField(
                controller: quantity,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'الكمية المستلمة'),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('إلغاء'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('حفظ الدفعة'),
          ),
        ],
      ),
    );
    if (confirmed == true) {
      final expiry = DateTime.tryParse(expiryDate.text.trim());
      final purchase = double.tryParse(purchasePrice.text.trim());
      final sale = double.tryParse(sellingPrice.text.trim());
      final count = int.tryParse(quantity.text.trim());
      if (batchNumber.text.trim().isEmpty ||
          expiry == null ||
          purchase == null ||
          sale == null ||
          count == null ||
          count < 1) {
        throw const FormatException('أدخل رقم التشغيلة والصلاحية والأسعار والكمية بشكل صحيح.');
      }
      await BackendApi.post('inventory/batches', {
        'productId': product['id'] as String,
        'batchNumber': batchNumber.text.trim(),
        'expiryDate': expiry.toUtc().toIso8601String(),
        'purchasePrice': purchase,
        'sellingPrice': sale,
        'quantity': count,
      });
      showMessage('تم استلام الدفعة وتسجيل حركة المخزون.');
    }
    batchNumber.dispose();
    expiryDate.dispose();
    purchasePrice.dispose();
    sellingPrice.dispose();
    quantity.dispose();
  }

  Future<void> countBatch(String barcode, Map<String, dynamic> product) async {
    final batches = List<Map<String, dynamic>>.from(product['batches'] as List? ?? const []);
    if (batches.isEmpty) {
      showMessage('لا توجد دفعات لهذا المنتج؛ استخدم استلام دفعة أولًا.');
      return;
    }
    final selected = await showModalBottomSheet<Map<String, dynamic>>(
      context: context,
      builder: (sheetContext) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            const ListTile(title: Text('اختر التشغيلة المطلوب جردها')),
            ...batches.map((batch) {
              final expiry = '${batch['expiryDate'] ?? ''}'.split('T').first;
              return ListTile(
                title: Text('${batch['batchNumber'] ?? 'بدون رقم'} • صلاحية $expiry'),
                subtitle: Text('الرصيد المسجل: ${batch['quantityAvailable'] ?? 0}'),
                onTap: () => Navigator.of(sheetContext).pop(batch),
              );
            }),
          ],
        ),
      ),
    );
    if (selected == null) return;

    final countedQuantity = TextEditingController(
      text: '${selected['quantityAvailable'] ?? 0}',
    );
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text('جرد التشغيلة ${selected['batchNumber'] ?? ''}'),
        content: TextField(
          controller: countedQuantity,
          autofocus: true,
          keyboardType: TextInputType.number,
          decoration: const InputDecoration(labelText: 'الكمية الفعلية'),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('إلغاء'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('حفظ الجرد'),
          ),
        ],
      ),
    );
    if (confirmed == true) {
      final count = int.tryParse(countedQuantity.text.trim());
      if (count == null || count < 0) {
        throw const FormatException('أدخل كمية جرد صحيحة.');
      }
      await BackendApi.post('inventory/count', {
        'batchId': selected['id'] as String,
        'countedQuantity': count,
        'note': 'جرد بالباركود $barcode',
      });
      showMessage('تم تحديث الرصيد وتسجيل فرق الجرد.');
    }
    countedQuantity.dispose();
  }

  Future<void> showMovementHistory(String batchId) async {
    try {
      final movements = await BackendApi.getList(
        'inventory/movements?batchId=${Uri.encodeComponent(batchId)}',
      );
      if (!mounted) return;
      const labels = <String, String>{
        'OPENING_BALANCE': 'رصيد افتتاحي',
        'RECEIPT': 'استلام',
        'ORDER_OUT': 'صرف لطلب',
        'ORDER_RETURN': 'إرجاع طلب',
        'ADJUSTMENT': 'تسوية مخزون',
        'STOCK_COUNT': 'فرق جرد',
        'WASTE': 'هالك',
      };
      await showModalBottomSheet<void>(
        context: context,
        builder: (sheetContext) => SafeArea(
          child: ListView(
            shrinkWrap: true,
            children: [
              const ListTile(title: Text('سجل حركة التشغيلة')),
              if (movements.isEmpty)
                const ListTile(title: Text('لا توجد حركات مسجلة'))
              else
                ...movements.map((movement) {
                  final actor = movement['performedBy'] as Map?;
                  final date = DateTime.tryParse('${movement['createdAt'] ?? ''}');
                  final quantity = int.tryParse('${movement['quantityChange']}') ?? 0;
                  return ListTile(
                    title: Text(
                      '${labels[movement['movementType']] ?? movement['movementType']}'
                      ' • ${quantity > 0 ? '+' : ''}$quantity',
                    ),
                    subtitle: Text(
                      '${movement['note'] ?? ''}'
                      '${actor?['fullName'] == null ? '' : ' • ${actor?['fullName']}'}'
                      '${date == null ? '' : '\n${DateFormat.yMd('ar_EG').add_Hm().format(date.toLocal())}'}',
                    ),
                    isThreeLine: true,
                  );
                }),
            ],
          ),
        ),
      );
    } catch (error) {
      showMessage('تعذر تحميل سجل الحركة: $error');
    }
  }

  @override
  Widget build(BuildContext context) => Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                FilledButton.icon(
                  onPressed: busy ? null : () => runBarcodeFlow(stockCount: false),
                  icon: const Icon(Icons.add_box_outlined),
                  label: const Text('استلام بالباركود'),
                ),
                OutlinedButton.icon(
                  onPressed: busy ? null : () => runBarcodeFlow(stockCount: true),
                  icon: const Icon(Icons.fact_check_outlined),
                  label: const Text('جرد بالباركود'),
                ),
              ],
            ),
          ),
          Expanded(
            child: FutureBuilder<List<Map<String, dynamic>>>(
              future: load(),
              builder: (context, snapshot) {
                if (snapshot.hasError) {
                  return Center(child: Text('تعذر تحميل المخزون: ${snapshot.error}'));
                }
                if (!snapshot.hasData) {
                  return const Center(child: CircularProgressIndicator());
                }
                final batches = snapshot.data!;
                if (batches.isEmpty) return const Center(child: Text('لا توجد دفعات مخزون'));
                return RefreshIndicator(
                  onRefresh: () async => setState(() {}),
                  child: ListView.builder(
                    itemCount: batches.length,
                    itemBuilder: (context, index) {
                      final batch = batches[index];
                      final product = Map<String, dynamic>.from(batch['product'] as Map);
                      final expiryText = '${batch['expiryDate'] ?? ''}'.split('T').first;
                      final expiry = DateTime.tryParse(expiryText);
                      final expired = expiry != null && expiry.isBefore(DateTime.now());
                      return ListTile(
                        leading: Icon(
                          expired ? Icons.warning_amber_rounded : Icons.inventory_2_outlined,
                          color: expired ? Colors.red : null,
                        ),
                        title: Text(product['nameAr']?.toString() ?? 'منتج'),
                        subtitle: Text(
                          'دفعة ${batch['batchNumber']} • صلاحية $expiryText'
                          '\nشراء ${money.format(double.tryParse('${batch['purchasePrice']}') ?? 0)}'
                          ' • بيع ${money.format(double.tryParse('${batch['sellingPrice']}') ?? 0)}',
                        ),
                        isThreeLine: true,
                        onTap: () => showMovementHistory(batch['id'] as String),
                        trailing: Text(
                          'الكمية\n${batch['quantityAvailable'] ?? 0}',
                          textAlign: TextAlign.center,
                          style: const TextStyle(fontWeight: FontWeight.bold),
                        ),
                      );
                    },
                  ),
                );
              },
            ),
          ),
        ],
      );
}

class OrdersPage extends StatefulWidget {
  const OrdersPage({super.key});
  @override
  State<OrdersPage> createState() => _OrdersPageState();
}

class _OrdersPageState extends State<OrdersPage> {
  bool busy = false;
  static const transitions = <String, List<String>>{
    'PENDING': ['CONFIRMED', 'CANCELLED'],
    'CONFIRMED': ['PROCESSING', 'CANCELLED'],
    'PROCESSING': ['READY', 'CANCELLED'],
    'READY': ['SHIPPED', 'COMPLETED'],
    'SHIPPED': ['COMPLETED'],
  };
  static const statusLabels = <String, String>{
    'PENDING': 'قيد الانتظار',
    'CONFIRMED': 'تم التأكيد',
    'PROCESSING': 'قيد التجهيز',
    'READY': 'جاهز',
    'SHIPPED': 'تم الشحن',
    'COMPLETED': 'مكتمل',
    'CANCELLED': 'ملغي',
  };

  Future<List<Map<String, dynamic>>> load() => BackendApi.getList('orders');

  Future<void> changeStatus(String id, String value) async {
    setState(() => busy = true);
    try {
      await BackendApi.patch('orders/${Uri.encodeComponent(id)}/status', {'status': value});
      if (mounted) setState(() {});
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('تعذر تحديث حالة الطلب: $error')),
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<List<Map<String, dynamic>>>(
        future: load(),
        builder: (context, snapshot) {
          if (snapshot.hasError) return Center(child: Text('تعذر تحميل الطلبات: ${snapshot.error}'));
          if (!snapshot.hasData) return const Center(child: CircularProgressIndicator());
          final orders = snapshot.data!;
          if (orders.isEmpty) return const Center(child: Text('لا توجد طلبات'));
          return RefreshIndicator(
            onRefresh: () async => setState(() {}),
            child: ListView.builder(
              itemCount: orders.length,
              itemBuilder: (context, index) {
                final order = orders[index];
                final id = order['id'].toString();
                final status = order['status']?.toString() ?? '';
                final items = List<Map<String, dynamic>>.from(order['items'] as List? ?? const []);
                final itemSummary = items
                    .map((item) => '${item['quantity']} × ${item['productId'].toString().substring(0, 8)}')
                    .join('، ');
                final options = transitions[status] ?? const <String>[];
                final contactName = order['contactName']?.toString() ?? 'عميل مسجل';
                final contactPhone = order['contactPhone']?.toString() ?? '';
                return ListTile(
                  title: Text('طلب ${id.substring(0, 8)} • ${statusLabels[status] ?? status}'),
                  subtitle: Text(
                    '$contactName${contactPhone.isEmpty ? '' : ' • $contactPhone'}'
                    '\n${money.format(double.tryParse('${order['total']}') ?? 0)}'
                    '${itemSummary.isEmpty ? '' : '\n$itemSummary'}',
                  ),
                  isThreeLine: true,
                  trailing: options.isEmpty
                      ? null
                      : PopupMenuButton<String>(
                          enabled: !busy,
                          onSelected: (value) => changeStatus(id, value),
                          itemBuilder: (context) => options
                              .map((value) => PopupMenuItem(
                                    value: value,
                                    child: Text(statusLabels[value] ?? value),
                                  ))
                              .toList(),
                        ),
                );
              },
            ),
          );
        },
      );
}

class MyOrdersPage extends StatefulWidget { const MyOrdersPage({super.key}); @override State<MyOrdersPage> createState()=>_MyOrdersPageState(); }
class _MyOrdersPageState extends State<MyOrdersPage> {
 Future<List<Map<String,dynamic>>> load() async=>List<Map<String,dynamic>>.from(await db.from('orders').select('id,status,total,created_at').eq('customer_id',db.auth.currentUser!.id).order('created_at',ascending:false));
 @override Widget build(BuildContext context)=>FutureBuilder(future:load(),builder:(c,s){if(s.hasError)return Center(child:Text('خطأ: ${s.error}'));if(!s.hasData)return const Center(child:CircularProgressIndicator());return ListView(children:s.data!.map((o)=>ListTile(title:Text('طلب ${o['id'].toString().substring(0,8)}'),subtitle:Text(o['status']),trailing:Text(money.format(o['total'])))).toList());});
}

class UploadPrescriptionPage extends StatefulWidget { const UploadPrescriptionPage({super.key}); @override State<UploadPrescriptionPage> createState()=>_UploadPrescriptionPageState(); }
class _UploadPrescriptionPageState extends State<UploadPrescriptionPage> {
 final notes=TextEditingController(); bool busy=false;
 Future<void> upload() async { final x=await ImagePicker().pickImage(source:ImageSource.gallery,imageQuality:85); if(x==null)return; setState(()=>busy=true); try { final uid=db.auth.currentUser!.id, path='$uid/${DateTime.now().millisecondsSinceEpoch}_${x.name}'; await db.storage.from('prescriptions').upload(path,File(x.path)); await db.from('prescriptions').insert({'customer_id':uid,'image_path':path,'notes':notes.text.trim()}); if(mounted)ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content:Text('تم رفع الروشتة'))); } catch(e){if(mounted)ScaffoldMessenger.of(context).showSnackBar(SnackBar(content:Text('فشل الرفع: $e')));} finally{if(mounted)setState(()=>busy=false);} }
 @override Widget build(BuildContext context)=>Padding(padding:const EdgeInsets.all(20),child:Column(children:[TextField(controller:notes,decoration:const InputDecoration(labelText:'ملاحظات (اختياري)')),const SizedBox(height:16),FilledButton.icon(onPressed:busy?null:upload,icon:const Icon(Icons.upload_file),label:Text(busy?'جارٍ الرفع...':'اختيار صورة الروشتة ورفعها'))]));
}

class PrescriptionsPage extends StatefulWidget {
  const PrescriptionsPage({super.key});
  @override
  State<PrescriptionsPage> createState() => _PrescriptionsPageState();
}

class _PrescriptionsPageState extends State<PrescriptionsPage> {
  bool busy = false;

  Future<List<Map<String, dynamic>>> load() => BackendApi.getList('prescriptions/queue');

  Future<void> review(String id, String decision) async {
    setState(() => busy = true);
    try {
      await BackendApi.post('prescriptions/${Uri.encodeComponent(id)}/review', {
        'decision': decision,
      });
      if (mounted) setState(() {});
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('تعذر مراجعة الروشتة: $error')),
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<List<Map<String, dynamic>>>(
        future: load(),
        builder: (context, snapshot) {
          if (snapshot.hasError) return Center(child: Text('تعذر تحميل الروشتات: ${snapshot.error}'));
          if (!snapshot.hasData) return const Center(child: CircularProgressIndicator());
          final prescriptions = snapshot.data!;
          if (prescriptions.isEmpty) return const Center(child: Text('لا توجد روشتات للمراجعة'));
          return RefreshIndicator(
            onRefresh: () async => setState(() {}),
            child: ListView.builder(
              itemCount: prescriptions.length,
              itemBuilder: (context, index) {
                final prescription = prescriptions[index];
                final id = prescription['id'].toString();
                final customer = Map<String, dynamic>.from(
                  prescription['customer'] as Map? ?? const {},
                );
                return ListTile(
                  title: Text('روشتة ${id.substring(0, 8)} • ${customer['fullName'] ?? ''}'),
                  subtitle: Text(
                    '${prescription['status']} • ${prescription['notes'] ?? ''}'
                    '${customer['phone'] == null ? '' : '\n${customer['phone']}'}',
                  ),
                  isThreeLine: true,
                  trailing: Wrap(
                    children: [
                      IconButton(
                        onPressed: busy ? null : () => review(id, 'APPROVED'),
                        tooltip: 'اعتماد',
                        icon: const Icon(Icons.check, color: Colors.green),
                      ),
                      IconButton(
                        onPressed: busy ? null : () => review(id, 'REJECTED'),
                        tooltip: 'رفض',
                        icon: const Icon(Icons.close, color: Colors.red),
                      ),
                    ],
                  ),
                );
              },
            ),
          );
        },
      );
}
