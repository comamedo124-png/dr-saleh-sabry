import 'dart:async';
import 'dart:convert';
import 'dart:ui' show TextDirection;
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

const backendApiUrl = String.fromEnvironment('BACKEND_API_URL');
final db = Supabase.instance.client;
final money = NumberFormat.currency(locale: 'ar_EG', symbol: 'ج.م ');

class PharmacyApp extends StatelessWidget {
  const PharmacyApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'DR saleh sabry',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          colorScheme: ColorScheme.fromSeed(
            seedColor: const Color(0xff087e72),
          ),
          useMaterial3: true,
        ),
        builder: (context, child) => Directionality(
          textDirection: TextDirection.rtl,
          child: child ?? const SizedBox.shrink(),
        ),
        home: const StorePage(),
      );
}

class Medicine {
  const Medicine({
    required this.id,
    required this.name,
    required this.genericName,
    required this.description,
    required this.imageUrl,
    required this.requiresPrescription,
    required this.availableQuantity,
    this.sellingPrice,
  });

  final String id;
  final String name;
  final String genericName;
  final String description;
  final String imageUrl;
  final bool requiresPrescription;
  final int availableQuantity;
  final double? sellingPrice;

  factory Medicine.fromJson(Map<String, dynamic> json) {
    final price = json['selling_price'];
    final quantity = json['available_quantity'];
    return Medicine(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      genericName: json['generic_name']?.toString() ?? '',
      description: json['description']?.toString() ?? '',
      imageUrl: json['image_url']?.toString() ?? '',
      requiresPrescription: json['requires_prescription'] == true,
      availableQuantity: quantity is num ? quantity.toInt() : 0,
      sellingPrice: price is num ? price.toDouble() : null,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'generic_name': genericName,
        'description': description,
        'image_url': imageUrl,
        'requires_prescription': requiresPrescription,
        'available_quantity': availableQuantity,
        'selling_price': sellingPrice,
      };
}

class CartLine {
  const CartLine({required this.medicine, required this.quantity});

  final Medicine medicine;
  final int quantity;

  CartLine withQuantity(int value) =>
      CartLine(medicine: medicine, quantity: value);

  Map<String, dynamic> toJson() => {
        'medicine': medicine.toJson(),
        'quantity': quantity,
      };

  factory CartLine.fromJson(Map<String, dynamic> json) {
    final medicine = json['medicine'];
    final quantity = json['quantity'];
    if (medicine is! Map || quantity is! num || quantity.toInt() < 1) {
      throw const FormatException('Invalid saved cart item');
    }
    return CartLine(
      medicine: Medicine.fromJson(Map<String, dynamic>.from(medicine)),
      quantity: quantity.toInt(),
    );
  }
}

class CheckoutDetails {
  const CheckoutDetails({
    required this.name,
    required this.phone,
    required this.address,
    required this.note,
    this.prescriptionId,
  });

  final String name;
  final String phone;
  final String address;
  final String note;
  final String? prescriptionId;
}

class StorePage extends StatefulWidget {
  const StorePage({super.key});

  @override
  State<StorePage> createState() => _StorePageState();
}

class _StorePageState extends State<StorePage> {
  static const _cartStorageKey = 'dr-saleh-customer-cart-v1';

  int _tab = 0;
  bool _cartReady = false;
  String? _cartError;
  List<CartLine> _cart = [];
  late Future<List<Medicine>> _catalog;
  late final StreamSubscription<AuthState> _authSubscription;

  @override
  void initState() {
    super.initState();
    _catalog = _loadCatalog();
    _restoreCart();
    _authSubscription = db.auth.onAuthStateChange.listen((_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _authSubscription.cancel();
    super.dispose();
  }

  Future<List<Medicine>> _loadCatalog() async {
    final rows = await db.rpc('get_public_catalog');
    return List<Map<String, dynamic>>.from(rows)
        .map(Medicine.fromJson)
        .where((medicine) => medicine.id.isNotEmpty)
        .toList();
  }

  Future<void> _restoreCart() async {
    try {
      final preferences = await SharedPreferences.getInstance();
      final saved = preferences.getString(_cartStorageKey);
      if (saved != null) {
        final decoded = jsonDecode(saved);
        if (decoded is! List) {
          throw const FormatException('Saved cart is not a list');
        }
        _cart = decoded
            .map((item) => CartLine.fromJson(
                  Map<String, dynamic>.from(item as Map),
                ))
            .toList();
      }
    } catch (_) {
      _cartError = 'تعذر استعادة السلة المحفوظة. أعد إضافة المنتجات.';
    } finally {
      if (mounted) setState(() => _cartReady = true);
    }
  }

  Future<void> _saveCart() async {
    final preferences = await SharedPreferences.getInstance();
    final saved = jsonEncode(_cart.map((line) => line.toJson()).toList());
    final ok = await preferences.setString(_cartStorageKey, saved);
    if (!ok && mounted) {
      _showMessage('تعذر حفظ السلة على هذا الجهاز.');
    }
  }

  void _showMessage(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
  }

  Future<void> _addToCart(Medicine medicine) async {
    if (medicine.availableQuantity < 1 || medicine.sellingPrice == null) {
      _showMessage('هذا المنتج غير متاح حاليًا.');
      return;
    }
    final index = _cart.indexWhere((line) => line.medicine.id == medicine.id);
    if (index >= 0) {
      if (_cart[index].quantity >= medicine.availableQuantity) {
        _showMessage('وصلت للكمية المتاحة من هذا المنتج.');
        return;
      }
      _cart[index] = _cart[index].withQuantity(_cart[index].quantity + 1);
    } else {
      _cart.add(CartLine(medicine: medicine, quantity: 1));
    }
    setState(() {});
    await _saveCart();
    _showMessage('تمت الإضافة إلى السلة.');
  }

  Future<void> _setQuantity(CartLine line, int quantity) async {
    final index = _cart.indexWhere((item) => item.medicine.id == line.medicine.id);
    if (index < 0) return;
    if (quantity <= 0) {
      _cart.removeAt(index);
    } else if (quantity <= line.medicine.availableQuantity) {
      _cart[index] = line.withQuantity(quantity);
    } else {
      _showMessage('الكمية المطلوبة أكبر من المخزون المتاح.');
    }
    setState(() {});
    await _saveCart();
  }

  double get _cartTotal => _cart.fold<double>(
        0,
        (total, line) =>
            total + (line.medicine.sellingPrice ?? 0) * line.quantity,
      );

  Future<void> _checkout() async {
    if (_cart.isEmpty) return;
    if (backendApiUrl.trim().isEmpty) {
      _showMessage('إتمام الطلب غير متاح حتى يتم ربط خدمة الطلبات.');
      return;
    }

    final user = db.auth.currentUser;
    final needsPrescription =
        _cart.any((line) => line.medicine.requiresPrescription);
    if (needsPrescription && user == null) {
      _showMessage('الأدوية التي تحتاج روشتة تتطلب تسجيل الدخول ورفعها.');
      return;
    }

    List<Map<String, dynamic>> prescriptions = [];
    if (needsPrescription) {
      try {
        prescriptions = List<Map<String, dynamic>>.from(
          await db
              .from('prescriptions')
              .select('id,created_at')
              .eq('customer_id', user!.id)
              .eq('status', 'approved')
              .order('created_at', ascending: false),
        );
      } catch (_) {
        _showMessage('تعذر تحميل الروشتات المعتمدة. حاول مرة أخرى.');
        return;
      }
      if (prescriptions.isEmpty) {
        _showMessage('ارفع الروشتة وسجّل الدخول، ثم أعد الطلب بعد اعتمادها.');
        return;
      }
    }

    final details = await showDialog<CheckoutDetails>(
      context: context,
      builder: (context) => CheckoutDialog(
        prescriptions: prescriptions,
        needsPrescription: needsPrescription,
      ),
    );
    if (details == null) return;

    try {
      final baseUrl = backendApiUrl.trim().replaceAll(RegExp(r'/+$'), '');
      final isGuest = user == null;
      final uri = Uri.parse(
        '$baseUrl/orders${isGuest ? '/guest' : ''}',
      );
      final headers = <String, String>{
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      };
      if (!isGuest) {
        final token = db.auth.currentSession?.accessToken;
        if (token == null) {
          _showMessage('انتهت جلسة الدخول. سجّل الدخول مجددًا.');
          return;
        }
        headers['Authorization'] = 'Bearer $token';
      }
      final body = <String, dynamic>{
        'items': _cart
            .map((line) => {
                  'productId': line.medicine.id,
                  'quantity': line.quantity,
                })
            .toList(),
        'contactName': details.name,
        'contactPhone': details.phone,
        'deliveryAddress': details.address,
        'customerNote': details.note,
        if (details.prescriptionId != null)
          'prescriptionId': details.prescriptionId,
      };
      final response = await http
          .post(uri, headers: headers, body: jsonEncode(body))
          .timeout(const Duration(seconds: 25));
      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw Exception(_apiErrorMessage(response));
      }
      final decoded = jsonDecode(response.body);
      final orderId = decoded is Map ? decoded['id']?.toString() : null;
      setState(() {
        _cart = [];
        _cartError = null;
      });
      await _saveCart();
      _showMessage(
        orderId == null
            ? 'تم استلام طلبك بنجاح.'
            : 'تم استلام طلبك رقم ${orderId.substring(0, orderId.length > 8 ? 8 : orderId.length)}.',
      );
      setState(() => _tab = 2);
    } on TimeoutException {
      _showMessage('انتهت مهلة الاتصال. تحقق من اتصال الإنترنت وحاول مجددًا.');
    } catch (error) {
      _showMessage('تعذر إرسال الطلب: $error');
    }
  }

  String _apiErrorMessage(http.Response response) {
    try {
      final decoded = jsonDecode(response.body);
      if (decoded is Map && decoded['message'] != null) {
        final message = decoded['message'];
        return message is List ? message.join('، ') : message.toString();
      }
    } catch (_) {
      return 'الخادم رفض الطلب (${response.statusCode}).';
    }
    return 'الخادم رفض الطلب (${response.statusCode}).';
  }

  @override
  Widget build(BuildContext context) {
    final user = db.auth.currentUser;
    final pages = [
      CatalogTab(
        catalog: _catalog,
        onRefresh: () => setState(() => _catalog = _loadCatalog()),
        onAdd: _addToCart,
      ),
      CartTab(
        lines: _cart,
        ready: _cartReady,
        error: _cartError,
        total: _cartTotal,
        onQuantity: _setQuantity,
        onCheckout: _checkout,
      ),
      AccountTab(
        user: user,
        onChanged: () => setState(() {}),
      ),
    ];

    return Scaffold(
      appBar: AppBar(
        title: const Text('DR saleh sabry'),
        actions: [
          if (user == null)
            TextButton.icon(
              onPressed: () => _openPage(const AuthPage()),
              icon: const Icon(Icons.login),
              label: const Text('دخول اختياري'),
            )
          else
            IconButton(
              tooltip: 'تسجيل الخروج',
              onPressed: () async {
                await db.auth.signOut();
                if (mounted) _showMessage('تم تسجيل الخروج.');
              },
              icon: const Icon(Icons.logout),
            ),
        ],
      ),
      body: IndexedStack(index: _tab, children: pages),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (index) => setState(() => _tab = index),
        destinations: [
          const NavigationDestination(
            icon: Icon(Icons.medication_outlined),
            selectedIcon: Icon(Icons.medication),
            label: 'المنتجات',
          ),
          NavigationDestination(
            icon: const Icon(Icons.shopping_cart_outlined),
            selectedIcon: const Icon(Icons.shopping_cart),
            label: _cart.isEmpty ? 'السلة' : 'السلة (${_cart.length})',
          ),
          const NavigationDestination(
            icon: Icon(Icons.person_outline),
            selectedIcon: Icon(Icons.person),
            label: 'حسابي',
          ),
        ],
      ),
    );
  }

  Future<void> _openPage(Widget page) async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => page),
    );
    if (mounted) setState(() {});
  }
}

class CatalogTab extends StatefulWidget {
  const CatalogTab({
    required this.catalog,
    required this.onRefresh,
    required this.onAdd,
    super.key,
  });

  final Future<List<Medicine>> catalog;
  final VoidCallback onRefresh;
  final ValueChanged<Medicine> onAdd;

  @override
  State<CatalogTab> createState() => _CatalogTabState();
}

class _CatalogTabState extends State<CatalogTab> {
  String _query = '';

  @override
  Widget build(BuildContext context) => FutureBuilder<List<Medicine>>(
        future: widget.catalog,
        builder: (context, snapshot) {
          if (snapshot.hasError) {
            return _MessageState(
              icon: Icons.cloud_off,
              title: 'تعذر تحميل المنتجات',
              detail: 'تحقق من اتصال الخدمة أو إعدادات الكتالوج. ${snapshot.error}',
              onRetry: widget.onRefresh,
            );
          }
          if (!snapshot.hasData) {
            return const Center(child: CircularProgressIndicator());
          }

          final products = snapshot.data!
              .where((medicine) =>
                  '${medicine.name} ${medicine.genericName}'
                      .toLowerCase()
                      .contains(_query.toLowerCase()))
              .toList();
          return Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                child: TextField(
                  decoration: const InputDecoration(
                    prefixIcon: Icon(Icons.search),
                    labelText: 'ابحث عن دواء',
                    border: OutlineInputBorder(),
                  ),
                  onChanged: (value) => setState(() => _query = value.trim()),
                ),
              ),
              Expanded(
                child: products.isEmpty
                    ? const Center(
                        child: Text('لا توجد منتجات مطابقة أو لم تُضف منتجات بعد.'),
                      )
                    : RefreshIndicator(
                        onRefresh: () async => widget.onRefresh(),
                        child: ListView.builder(
                          padding: const EdgeInsets.fromLTRB(12, 4, 12, 16),
                          itemCount: products.length,
                          itemBuilder: (context, index) {
                            final product = products[index];
                            final available = product.availableQuantity > 0 &&
                                product.sellingPrice != null;
                            return Card(
                              margin: const EdgeInsets.symmetric(vertical: 5),
                              child: ListTile(
                                contentPadding: const EdgeInsets.symmetric(
                                  horizontal: 14,
                                  vertical: 6,
                                ),
                                leading: const CircleAvatar(
                                  child: Icon(Icons.medication),
                                ),
                                title: Text(product.name),
                                subtitle: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    if (product.genericName.isNotEmpty)
                                      Text(product.genericName),
                                    const SizedBox(height: 4),
                                    Text(
                                      available
                                          ? 'المتاح: ${product.availableQuantity}'
                                          : 'غير متاح حاليًا',
                                    ),
                                    if (product.requiresPrescription)
                                      const Text('يتطلب روشتة طبية'),
                                  ],
                                ),
                                isThreeLine: true,
                                trailing: SizedBox(
                                  width: 110,
                                  child: Column(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    crossAxisAlignment: CrossAxisAlignment.end,
                                    children: [
                                      Text(
                                        product.sellingPrice == null
                                            ? '—'
                                            : money.format(product.sellingPrice),
                                        style: const TextStyle(
                                          fontWeight: FontWeight.bold,
                                        ),
                                      ),
                                      IconButton(
                                        tooltip: 'أضف إلى السلة',
                                        onPressed: available
                                            ? () => widget.onAdd(product)
                                            : null,
                                        icon: const Icon(
                                          Icons.add_shopping_cart,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            );
                          },
                        ),
                      ),
              ),
            ],
          );
        },
      );
}

class CartTab extends StatelessWidget {
  const CartTab({
    required this.lines,
    required this.ready,
    required this.error,
    required this.total,
    required this.onQuantity,
    required this.onCheckout,
    super.key,
  });

  final List<CartLine> lines;
  final bool ready;
  final String? error;
  final double total;
  final Future<void> Function(CartLine line, int quantity) onQuantity;
  final VoidCallback onCheckout;

  @override
  Widget build(BuildContext context) {
    if (!ready) return const Center(child: CircularProgressIndicator());
    return Column(
      children: [
        if (error != null)
          MaterialBanner(
            content: Text(error!),
            actions: const [SizedBox.shrink()],
          ),
        Expanded(
          child: lines.isEmpty
              ? const Center(child: Text('السلة فارغة. أضف ما تحتاجه من المنتجات.'))
              : ListView.builder(
                  padding: const EdgeInsets.all(12),
                  itemCount: lines.length,
                  itemBuilder: (context, index) {
                    final line = lines[index];
                    return Card(
                      child: ListTile(
                        title: Text(line.medicine.name),
                        subtitle: Text(
                          '${money.format(line.medicine.sellingPrice ?? 0)} للقطعة',
                        ),
                        trailing: Wrap(
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            IconButton(
                              onPressed: () =>
                                  onQuantity(line, line.quantity - 1),
                              icon: const Icon(Icons.remove_circle_outline),
                            ),
                            Text('${line.quantity}'),
                            IconButton(
                              onPressed: () =>
                                  onQuantity(line, line.quantity + 1),
                              icon: const Icon(Icons.add_circle_outline),
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
        ),
        if (lines.isNotEmpty)
          SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      'الإجمالي التقديري: ${money.format(total)}',
                      style: const TextStyle(fontWeight: FontWeight.bold),
                    ),
                  ),
                  FilledButton(
                    onPressed: onCheckout,
                    child: const Text('إتمام الطلب'),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

class CheckoutDialog extends StatefulWidget {
  const CheckoutDialog({
    required this.prescriptions,
    required this.needsPrescription,
    super.key,
  });

  final List<Map<String, dynamic>> prescriptions;
  final bool needsPrescription;

  @override
  State<CheckoutDialog> createState() => _CheckoutDialogState();
}

class _CheckoutDialogState extends State<CheckoutDialog> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _address = TextEditingController();
  final _note = TextEditingController();
  String? _prescriptionId;

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    _address.dispose();
    _note.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
        title: const Text('بيانات التوصيل'),
        content: SizedBox(
          width: 420,
          child: Form(
            key: _formKey,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TextFormField(
                    controller: _name,
                    decoration: const InputDecoration(labelText: 'الاسم'),
                    validator: (value) => (value?.trim().length ?? 0) < 2
                        ? 'اكتب الاسم'
                        : null,
                  ),
                  TextFormField(
                    controller: _phone,
                    keyboardType: TextInputType.phone,
                    decoration: const InputDecoration(labelText: 'رقم الهاتف'),
                    validator: (value) => (value?.trim().length ?? 0) < 7
                        ? 'اكتب رقم هاتف صحيحًا'
                        : null,
                  ),
                  TextFormField(
                    controller: _address,
                    maxLines: 2,
                    decoration: const InputDecoration(
                      labelText: 'عنوان التوصيل بالتفصيل',
                    ),
                    validator: (value) => (value?.trim().length ?? 0) < 5
                        ? 'اكتب عنوان التوصيل'
                        : null,
                  ),
                  TextFormField(
                    controller: _note,
                    maxLines: 2,
                    decoration: const InputDecoration(
                      labelText: 'ملاحظة (اختياري)',
                    ),
                  ),
                  if (widget.needsPrescription)
                    DropdownButtonFormField<String>(
                      value: _prescriptionId,
                      decoration: const InputDecoration(
                        labelText: 'الروشتة المعتمدة',
                      ),
                      items: widget.prescriptions
                          .map((prescription) => DropdownMenuItem(
                                value: prescription['id'].toString(),
                                child: Text(
                                  'روشتة ${prescription['id'].toString().substring(0, 8)}',
                                ),
                              ))
                          .toList(),
                      onChanged: (value) =>
                          setState(() => _prescriptionId = value),
                      validator: (value) =>
                          value == null ? 'اختر الروشتة المعتمدة' : null,
                    ),
                ],
              ),
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('رجوع'),
          ),
          FilledButton(
            onPressed: () {
              if (!_formKey.currentState!.validate()) return;
              Navigator.pop(
                context,
                CheckoutDetails(
                  name: _name.text.trim(),
                  phone: _phone.text.trim(),
                  address: _address.text.trim(),
                  note: _note.text.trim(),
                  prescriptionId: _prescriptionId,
                ),
              );
            },
            child: const Text('إرسال الطلب'),
          ),
        ],
      );
}

class AccountTab extends StatelessWidget {
  const AccountTab({required this.user, required this.onChanged, super.key});

  final User? user;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) {
    if (user == null) {
      return Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 480),
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.shopping_bag_outlined, size: 56),
                const SizedBox(height: 12),
                const Text(
                  'تقدر تتصفح المنتجات وتستخدم السلة بدون حساب.',
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 8),
                const Text(
                  'سجّل الدخول اختياريًا لمتابعة طلباتك ورفع الروشتات.',
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: () async {
                    await Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => const AuthPage(),
                      ),
                    );
                    onChanged();
                  },
                  child: const Text('تسجيل الدخول أو إنشاء حساب'),
                ),
              ],
            ),
          ),
        ),
      );
    }

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        ListTile(
          leading: const CircleAvatar(child: Icon(Icons.person)),
          title: const Text('الحساب'),
          subtitle: Text(user!.email ?? ''),
        ),
        const Divider(),
        ListTile(
          leading: const Icon(Icons.receipt_long),
          title: const Text('طلباتي'),
          onTap: () => Navigator.of(context).push(
            MaterialPageRoute<void>(builder: (_) => const MyOrdersPage()),
          ),
        ),
        ListTile(
          leading: const Icon(Icons.upload_file),
          title: const Text('رفع روشتة'),
          onTap: () => Navigator.of(context).push(
            MaterialPageRoute<void>(
              builder: (_) => const UploadPrescriptionPage(),
            ),
          ),
        ),
        ListTile(
          leading: const Icon(Icons.logout),
          title: const Text('تسجيل الخروج'),
          onTap: () => db.auth.signOut(),
        ),
      ],
    );
  }
}

class AuthPage extends StatefulWidget {
  const AuthPage({super.key});

  @override
  State<AuthPage> createState() => _AuthPageState();
}

class _AuthPageState extends State<AuthPage> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _signUp = false;
  bool _busy = false;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() => _busy = true);
    try {
      if (_signUp) {
        final response = await db.auth.signUp(
          email: _email.text.trim(),
          password: _password.text,
        );
        if (mounted && response.session == null) {
          _show('تم إنشاء الحساب. تحقق من بريدك لتأكيده ثم سجّل الدخول.');
        } else if (mounted) {
          Navigator.pop(context);
        }
      } else {
        await db.auth.signInWithPassword(
          email: _email.text.trim(),
          password: _password.text,
        );
        if (mounted) Navigator.pop(context);
      }
    } on AuthException catch (error) {
      if (mounted) _show(error.message);
    } catch (error) {
      if (mounted) _show('تعذر إكمال العملية: $error');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _show(String text) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(_signUp ? 'إنشاء حساب' : 'تسجيل الدخول')),
        body: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 440),
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TextField(
                    controller: _email,
                    keyboardType: TextInputType.emailAddress,
                    decoration:
                        const InputDecoration(labelText: 'البريد الإلكتروني'),
                  ),
                  TextField(
                    controller: _password,
                    obscureText: true,
                    decoration:
                        const InputDecoration(labelText: 'كلمة المرور'),
                  ),
                  const SizedBox(height: 16),
                  FilledButton(
                    onPressed: _busy ? null : _submit,
                    child: Text(
                      _busy
                          ? 'جارٍ التنفيذ...'
                          : _signUp
                              ? 'إنشاء الحساب'
                              : 'تسجيل الدخول',
                    ),
                  ),
                  TextButton(
                    onPressed: _busy ? null : () => setState(() => _signUp = !_signUp),
                    child: Text(
                      _signUp
                          ? 'لديك حساب؟ سجّل الدخول'
                          : 'ليس لديك حساب؟ أنشئ حسابًا',
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
}

class MyOrdersPage extends StatelessWidget {
  const MyOrdersPage({super.key});

  Future<List<Map<String, dynamic>>> _load() async {
    final user = db.auth.currentUser;
    if (user == null) return [];
    final rows = await db
        .from('orders')
        .select('id,status,total,created_at')
        .eq('customer_id', user.id)
        .order('created_at', ascending: false);
    return List<Map<String, dynamic>>.from(rows);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('طلباتي')),
        body: FutureBuilder<List<Map<String, dynamic>>>(
          future: _load(),
          builder: (context, snapshot) {
            if (snapshot.hasError) {
              return Center(child: Text('تعذر تحميل الطلبات: ${snapshot.error}'));
            }
            if (!snapshot.hasData) {
              return const Center(child: CircularProgressIndicator());
            }
            if (snapshot.data!.isEmpty) {
              return const Center(child: Text('لا توجد طلبات مرتبطة بالحساب.'));
            }
            return ListView(
              children: snapshot.data!
                  .map(
                    (order) => ListTile(
                      title: Text('طلب ${order['id'].toString().substring(0, 8)}'),
                      subtitle: Text(order['status'].toString()),
                      trailing: Text(money.format(order['total'])),
                    ),
                  )
                  .toList(),
            );
          },
        ),
      );
}

class UploadPrescriptionPage extends StatefulWidget {
  const UploadPrescriptionPage({super.key});

  @override
  State<UploadPrescriptionPage> createState() => _UploadPrescriptionPageState();
}

class _UploadPrescriptionPageState extends State<UploadPrescriptionPage> {
  final _notes = TextEditingController();
  bool _busy = false;

  @override
  void dispose() {
    _notes.dispose();
    super.dispose();
  }

  Future<void> _upload() async {
    final image = await ImagePicker().pickImage(
      source: ImageSource.gallery,
      imageQuality: 85,
    );
    if (image == null || !mounted) return;
    setState(() => _busy = true);
    try {
      final user = db.auth.currentUser;
      if (user == null) throw StateError('سجّل الدخول أولًا.');
      final path =
          '${user.id}/${DateTime.now().millisecondsSinceEpoch}_${image.name}';
      await db.storage
          .from('prescriptions')
          .uploadBinary(path, await image.readAsBytes());
      await db.from('prescriptions').insert({
        'customer_id': user.id,
        'image_path': path,
        'notes': _notes.text.trim(),
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('تم رفع الروشتة للمراجعة.')),
        );
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('فشل رفع الروشتة: $error')),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('رفع روشتة')),
        body: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            children: [
              TextField(
                controller: _notes,
                decoration:
                    const InputDecoration(labelText: 'ملاحظات (اختياري)'),
              ),
              const SizedBox(height: 16),
              FilledButton.icon(
                onPressed: _busy ? null : _upload,
                icon: const Icon(Icons.upload_file),
                label: Text(_busy ? 'جارٍ الرفع...' : 'اختيار صورة الروشتة'),
              ),
            ],
          ),
        ),
      );
}

class _MessageState extends StatelessWidget {
  const _MessageState({
    required this.icon,
    required this.title,
    required this.detail,
    required this.onRetry,
  });

  final IconData icon;
  final String title;
  final String detail;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 48),
              const SizedBox(height: 12),
              Text(title, style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 8),
              Text(detail, textAlign: TextAlign.center),
              const SizedBox(height: 12),
              OutlinedButton(
                onPressed: onRetry,
                child: const Text('إعادة المحاولة'),
              ),
            ],
          ),
        ),
      );
}

