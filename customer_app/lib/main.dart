import 'dart:convert';

import 'package:flutter/material.dart';
<<<<<<< HEAD
import 'package:supabase_flutter/supabase_flutter.dart';
import 'store_app.dart';

const supabaseUrl = String.fromEnvironment('SUPABASE_URL');
const supabaseKey = String.fromEnvironment('SUPABASE_PUBLISHABLE_KEY');
=======
import 'package:http/http.dart' as http;
import 'package:intl/intl.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

const supabaseUrl = String.fromEnvironment('SUPABASE_URL');
const supabaseKey = String.fromEnvironment('SUPABASE_PUBLISHABLE_KEY');
const backendApiUrl = String.fromEnvironment('BACKEND_API_URL');
final db = Supabase.instance.client;
final money = NumberFormat.currency(locale: 'ar_EG', symbol: 'ج.م ');
>>>>>>> 2af1252f9481d80af5b3298d1f9f452ac367e2d4

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  if (supabaseUrl.isEmpty || supabaseKey.isEmpty) {
    runApp(const ConfigErrorApp());
    return;
  }
  await Supabase.initialize(url: supabaseUrl, publishableKey: supabaseKey);
  runApp(const PharmacyApp());
}

class ConfigErrorApp extends StatelessWidget {
  const ConfigErrorApp({super.key});
<<<<<<< HEAD

  @override
  Widget build(BuildContext context) => const MaterialApp(
        home: Scaffold(
          body: Center(
            child: Padding(
              padding: EdgeInsets.all(24),
              child: Text(
                'أضف SUPABASE_URL و SUPABASE_PUBLISHABLE_KEY عند البناء.',
                textAlign: TextAlign.center,
              ),
            ),
          ),
        ),
=======

  @override
  Widget build(BuildContext context) => const MaterialApp(
        home: Scaffold(
          body: Center(
            child: Padding(
              padding: EdgeInsets.all(24),
              child: Text(
                'أضف SUPABASE_URL و SUPABASE_PUBLISHABLE_KEY عند البناء.',
              ),
            ),
          ),
        ),
      );
}

class PharmacyApp extends StatelessWidget {
  const PharmacyApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'DR saleh sabry',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xff087e72)),
          useMaterial3: true,
          fontFamily: 'Roboto',
        ),
        home: const GuestSessionGate(),
      );
}

class GuestSessionGate extends StatefulWidget {
  const GuestSessionGate({super.key});

  @override
  State<GuestSessionGate> createState() => _GuestSessionGateState();
}

class _GuestSessionGateState extends State<GuestSessionGate> {
  late final Future<void> _session;

  @override
  void initState() {
    super.initState();
    _session = _ensureGuestSession();
  }

  Future<void> _ensureGuestSession() async {
    if (db.auth.currentSession == null) {
      await db.auth.signInAnonymously();
    }
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<void>(
        future: _session,
        builder: (context, snapshot) {
          if (snapshot.hasError) {
            return Scaffold(
              body: Center(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Text(
                    'تعذر بدء التطبيق كضيف. تحقق من تفعيل الدخول المجهول في Supabase.\n${snapshot.error}',
                    textAlign: TextAlign.center,
                  ),
                ),
              ),
            );
          }
          if (snapshot.connectionState != ConnectionState.done) {
            return const Scaffold(
              body: Center(child: CircularProgressIndicator()),
            );
          }
          return const HomePage();
        },
      );
}

class HomePage extends StatefulWidget {
  const HomePage({super.key});

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  int tab = 0;
  final Map<String, Map<String, dynamic>> cart = {};
  final Map<String, int> quantities = {};

  void _changeQuantity(Map<String, dynamic> medicine, int change) {
    final id = medicine['id'] as String;
    final next = (quantities[id] ?? 0) + change;
    setState(() {
      if (next <= 0) {
        quantities.remove(id);
        cart.remove(id);
      } else {
        quantities[id] = next;
        cart[id] = medicine;
      }
    });
  }

  Future<void> _checkout() async {
    if (cart.isEmpty) return;
    final orderId = await Navigator.of(context).push<String>(
      MaterialPageRoute(
        builder: (_) => CheckoutPage(
          items: cart.entries
              .map((entry) => {
                    'productId': entry.key,
                    'quantity': quantities[entry.key]!,
                  })
              .toList(),
        ),
      ),
    );
    if (orderId == null || !mounted) return;
    setState(() {
      cart.clear();
      quantities.clear();
      tab = 0;
    });
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('تم إرسال طلبك إلى الصيدلية • رقم الطلب: $orderId')),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cartCount = quantities.values.fold<int>(0, (sum, count) => sum + count);
    return Scaffold(
      appBar: AppBar(title: const Text('DR saleh sabry')),
      body: IndexedStack(
        index: tab,
        children: [
          CatalogPage(onAdd: (medicine) => _changeQuantity(medicine, 1)),
          CartPage(
            items: cart,
            quantities: quantities,
            onQuantityChanged: _changeQuantity,
            onCheckout: _checkout,
          ),
        ],
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: tab,
        onDestinationSelected: (value) => setState(() => tab = value),
        destinations: [
          const NavigationDestination(
            icon: Icon(Icons.medication),
            label: 'الأدوية',
          ),
          NavigationDestination(
            icon: Badge(
              isLabelVisible: cartCount > 0,
              label: Text('$cartCount'),
              child: const Icon(Icons.shopping_cart_outlined),
            ),
            label: 'السلة',
          ),
        ],
      ),
    );
  }
}

class CatalogPage extends StatefulWidget {
  const CatalogPage({required this.onAdd, super.key});

  final ValueChanged<Map<String, dynamic>> onAdd;

  @override
  State<CatalogPage> createState() => _CatalogPageState();
}

class _CatalogPageState extends State<CatalogPage> {
  Future<List<Map<String, dynamic>>> load() async {
    final rows = await db
        .from('medicines')
        .select(
          'id,name,generic_name,description,image_url,requires_prescription,is_active,inventory_batches(quantity,selling_price,expiry_date)',
        )
        .eq('is_active', true)
        .order('name');
    return List<Map<String, dynamic>>.from(rows);
  }

  int _quantity(Map<String, dynamic> batch) =>
      (batch['quantity'] as num?)?.toInt() ?? 0;

  double _price(Map<String, dynamic> batch) =>
      (batch['selling_price'] as num?)?.toDouble() ?? 0;

  bool _isAvailable(Map<String, dynamic> batch) {
    final expiry = DateTime.tryParse(batch['expiry_date']?.toString() ?? '');
    return _quantity(batch) > 0 &&
        expiry != null &&
        expiry.isAfter(DateTime.now());
  }

  @override
  Widget build(BuildContext context) => FutureBuilder(
        future: load(),
        builder: (context, snapshot) {
          if (snapshot.hasError) {
            return Center(child: Text('تعذر تحميل الأدوية: ${snapshot.error}'));
          }
          if (!snapshot.hasData) {
            return const Center(child: CircularProgressIndicator());
          }
          final rows = snapshot.data!;
          if (rows.isEmpty) return const Center(child: Text('لا توجد أدوية متاحة حالياً'));
          return RefreshIndicator(
            onRefresh: () async => setState(() {}),
            child: ListView.builder(
              itemCount: rows.length,
              itemBuilder: (context, index) {
                final medicine = rows[index];
                final batches =
                    List<Map<String, dynamic>>.from(medicine['inventory_batches'] ?? []);
                final available = batches.where(_isAvailable);
                final stock =
                    available.fold<int>(0, (sum, batch) => sum + _quantity(batch));
                final prices = available.map(_price).where((price) => price > 0).toList();
                final needsPrescription = medicine['requires_prescription'] == true;
                final price = prices.isEmpty
                    ? null
                    : prices.reduce((a, b) => a < b ? a : b);
                return ListTile(
                  leading: const CircleAvatar(child: Icon(Icons.medication)),
                  title: Text(medicine['name'] ?? ''),
                  subtitle: Text(
                    '${medicine['generic_name'] ?? ''}\n'
                    '${stock > 0 ? 'متاح بالمخزون: $stock' : 'غير متاح'}',
                  ),
                  isThreeLine: true,
                  trailing: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(needsPrescription
                          ? 'يتطلب روشتة'
                          : price == null
                              ? 'غير متاح'
                              : money.format(price)),
                      IconButton(
                        tooltip: 'أضف إلى السلة',
                        onPressed: stock > 0 && price != null && !needsPrescription
                            ? () => widget.onAdd(medicine)
                            : null,
                        icon: const Icon(Icons.add_shopping_cart),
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

class CartPage extends StatelessWidget {
  const CartPage({
    required this.items,
    required this.quantities,
    required this.onQuantityChanged,
    required this.onCheckout,
    super.key,
  });

  final Map<String, Map<String, dynamic>> items;
  final Map<String, int> quantities;
  final void Function(Map<String, dynamic>, int) onQuantityChanged;
  final VoidCallback onCheckout;

  @override
  Widget build(BuildContext context) {
    if (items.isEmpty) {
      return const Center(child: Text('سلتك فارغة. اختر الأدوية التي تريد طلبها.'));
    }
    return Column(
      children: [
        Expanded(
          child: ListView(
            children: items.entries.map((entry) {
              final medicine = entry.value;
              final batches = List<Map<String, dynamic>>.from(
                medicine['inventory_batches'] ?? [],
              );
              final prices = batches
                  .where((batch) {
                    final expiry =
                        DateTime.tryParse(batch['expiry_date']?.toString() ?? '');
                    return (batch['quantity'] as num? ?? 0) > 0 &&
                        expiry != null &&
                        expiry.isAfter(DateTime.now());
                  })
                  .map((batch) => (batch['selling_price'] as num?)?.toDouble() ?? 0)
                  .where((price) => price > 0)
                  .toList();
              final price =
                  prices.isEmpty ? 0.0 : prices.reduce((a, b) => a < b ? a : b);
              return ListTile(
                title: Text(medicine['name'] ?? ''),
                subtitle: Text(money.format(price)),
                trailing: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    IconButton(
                      onPressed: () => onQuantityChanged(medicine, -1),
                      icon: const Icon(Icons.remove_circle_outline),
                    ),
                    Text('${quantities[entry.key] ?? 0}'),
                    IconButton(
                      onPressed: () => onQuantityChanged(medicine, 1),
                      icon: const Icon(Icons.add_circle_outline),
                    ),
                  ],
                ),
              );
            }).toList(),
          ),
        ),
        Padding(
          padding: const EdgeInsets.all(16),
          child: SizedBox(
            width: double.infinity,
            child: FilledButton.icon(
              onPressed: onCheckout,
              icon: const Icon(Icons.check_circle_outline),
              label: const Text('تأكيد الطلب'),
            ),
          ),
        ),
      ],
    );
  }
}

class CheckoutPage extends StatefulWidget {
  const CheckoutPage({required this.items, super.key});

  final List<Map<String, dynamic>> items;

  @override
  State<CheckoutPage> createState() => _CheckoutPageState();
}

class _CheckoutPageState extends State<CheckoutPage> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _address = TextEditingController();
  bool _busy = false;

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    _address.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    if (backendApiUrl.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('خدمة الطلبات غير مهيأة حالياً.')),
      );
      return;
    }

    setState(() => _busy = true);
    try {
      final user = db.auth.currentUser;
      final session = db.auth.currentSession;
      if (user == null || session == null) {
        throw StateError('انتهت جلسة الضيف. أغلق التطبيق وافتحه مجدداً.');
      }
      final baseUrl = backendApiUrl.replaceFirst(RegExp(r'/+$'), '');
      final response = await http.post(
        Uri.parse('$baseUrl/api/v1/orders'),
        headers: {
          'Authorization': 'Bearer ${session.accessToken}',
          'Content-Type': 'application/json',
        },
        body: jsonEncode({
          'items': widget.items,
          'customerNote': 'اسم العميل: ${_name.text.trim()}\n'
              'رقم الهاتف: ${_phone.text.trim()}\n'
              'عنوان التوصيل: ${_address.text.trim()}',
        }),
      );
      final body = response.body.isEmpty
          ? <String, dynamic>{}
          : jsonDecode(response.body) as Map<String, dynamic>;
      if (response.statusCode < 200 || response.statusCode >= 300) {
        final message = body['message'];
        throw Exception(message is List ? message.join('\n') : message ?? 'تعذر إرسال الطلب');
      }
      if (!mounted) return;
      final orderId = body['id']?.toString() ?? 'تم بنجاح';
      Navigator.of(context).pop(orderId);
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('تعذر إرسال الطلب: $error')),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('بيانات التوصيل')),
        body: Form(
          key: _formKey,
          child: ListView(
            padding: const EdgeInsets.all(20),
            children: [
              const Text(
                'أدخل بياناتك لإرسال طلبك إلى الصيدلية',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _name,
                decoration: const InputDecoration(labelText: 'اسم العميل'),
                textInputAction: TextInputAction.next,
                validator: (value) => value == null || value.trim().isEmpty
                    ? 'أدخل اسم العميل'
                    : null,
              ),
              TextFormField(
                controller: _phone,
                decoration: const InputDecoration(labelText: 'رقم الهاتف'),
                keyboardType: TextInputType.phone,
                textInputAction: TextInputAction.next,
                validator: (value) {
                  final phone = value?.trim() ?? '';
                  if (phone.replaceAll(RegExp(r'[^0-9٠-٩۰-۹]'), '').length < 8) {
                    return 'أدخل رقم هاتف صحيحاً';
                  }
                  return null;
                },
              ),
              TextFormField(
                controller: _address,
                decoration: const InputDecoration(labelText: 'عنوان التوصيل'),
                minLines: 2,
                maxLines: 3,
                validator: (value) => value == null || value.trim().isEmpty
                    ? 'أدخل عنوان التوصيل'
                    : null,
              ),
              const SizedBox(height: 24),
              FilledButton(
                onPressed: _busy ? null : _submit,
                child: Text(_busy ? 'جارٍ إرسال الطلب...' : 'إرسال الطلب'),
              ),
            ],
          ),
        ),
>>>>>>> 2af1252f9481d80af5b3298d1f9f452ac367e2d4
      );
}
