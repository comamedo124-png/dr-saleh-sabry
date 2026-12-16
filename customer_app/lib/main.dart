import 'dart:io';
import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';

const supabaseUrl = String.fromEnvironment('SUPABASE_URL');
const supabaseKey = String.fromEnvironment('SUPABASE_PUBLISHABLE_KEY');
final db = Supabase.instance.client;
final money = NumberFormat.currency(locale: 'ar_EG', symbol: 'ج.م ');

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  if (supabaseUrl.isEmpty || supabaseKey.isEmpty) {
    runApp(const ConfigErrorApp()); return;
  }
  await Supabase.initialize(url: supabaseUrl, anonKey: supabaseKey);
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
  @override Widget build(BuildContext context) => StreamBuilder<AuthState>(stream: db.auth.onAuthStateChange, builder: (_, __) => db.auth.currentUser == null ? const LoginPage() : const HomePage());
}

class LoginPage extends StatefulWidget { const LoginPage({super.key}); @override State<LoginPage> createState()=>_LoginPageState(); }
class _LoginPageState extends State<LoginPage> {
 final email=TextEditingController(), password=TextEditingController(); bool busy=false, signup=false;
 Future<void> submit() async { setState(()=>busy=true); try { if(signup){ await db.auth.signUp(email:email.text.trim(),password:password.text); } else { await db.auth.signInWithPassword(email:email.text.trim(),password:password.text); } } on AuthException catch(e){ if(mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content:Text(e.message))); } finally { if(mounted)setState(()=>busy=false); } }
 @override Widget build(BuildContext context)=>Scaffold(body:Center(child:ConstrainedBox(constraints:const BoxConstraints(maxWidth:420),child:Padding(padding:const EdgeInsets.all(24),child:Column(mainAxisSize:MainAxisSize.min,children:[const Icon(Icons.local_pharmacy,size:64,color:Color(0xff087e72)),const SizedBox(height:12),const Text('DR saleh sabry',style:TextStyle(fontSize:25,fontWeight:FontWeight.bold)),TextField(controller:email,decoration:const InputDecoration(labelText:'البريد الإلكتروني')),TextField(controller:password,obscureText:true,decoration:const InputDecoration(labelText:'كلمة المرور')),const SizedBox(height:18),FilledButton(onPressed:busy?null:submit,child:Text(busy?'جارٍ التنفيذ...':signup?'إنشاء حساب':'تسجيل الدخول')),TextButton(onPressed:()=>setState(()=>signup=!signup),child:Text(signup?'لديك حساب؟ تسجيل الدخول':'إنشاء حساب جديد'))])))));
}

class HomePage extends StatefulWidget { const HomePage({super.key}); @override State<HomePage> createState()=>_HomePageState(); }
class _HomePageState extends State<HomePage> {
 int tab=0;
 @override Widget build(BuildContext context) { final pages = false ? [const CatalogPage(staff:true),const InventoryPage(),const OrdersPage(),const PrescriptionsPage()] : [const CatalogPage(staff:false),const MyOrdersPage(),const UploadPrescriptionPage()]; final labels=false?['الأدوية','المخزون','الطلبات','الروشتات']:['الأدوية','طلباتي','رفع روشتة']; return Scaffold(appBar:AppBar(title:const Text('DR saleh sabry'),actions:[IconButton(onPressed:()=>db.auth.signOut(),icon:const Icon(Icons.logout))]),body:pages[tab],bottomNavigationBar:NavigationBar(selectedIndex:tab,onDestinationSelected:(v)=>setState(()=>tab=v),destinations:List.generate(labels.length,(i)=>NavigationDestination(icon:Icon([Icons.medication,Icons.receipt_long,Icons.inventory,Icons.fact_check][i]),label:labels[i])))); }
}

class CatalogPage extends StatefulWidget { final bool staff; const CatalogPage({super.key,required this.staff}); @override State<CatalogPage> createState()=>_CatalogPageState(); }
class _CatalogPageState extends State<CatalogPage> {
 Future<List<Map<String,dynamic>>> load() async { final rows=await db.from('medicines').select('id,name,generic_name,description,image_url,requires_prescription,is_active,inventory_batches(quantity,selling_price,expiry_date)').eq('is_active',true).order('name'); return List<Map<String,dynamic>>.from(rows); }
 Future<void> addMedicine() async { final name=TextEditingController(), generic=TextEditingController(); final ok=await showDialog<bool>(context:context,builder:(c)=>AlertDialog(title:const Text('إضافة دواء'),content:Column(mainAxisSize:MainAxisSize.min,children:[TextField(controller:name,decoration:const InputDecoration(labelText:'اسم الدواء')),TextField(controller:generic,decoration:const InputDecoration(labelText:'الاسم العلمي'))]),actions:[TextButton(onPressed:()=>Navigator.pop(c,false),child:const Text('إلغاء')),FilledButton(onPressed:()=>Navigator.pop(c,true),child:const Text('حفظ'))])); if(ok==true && name.text.trim().isNotEmpty){ await db.from('medicines').insert({'name':name.text.trim(),'generic_name':generic.text.trim()}); setState((){}); } }
 @override Widget build(BuildContext context)=>Scaffold(floatingActionButton:widget.staff?FloatingActionButton(onPressed:addMedicine,child:const Icon(Icons.add)):null,body:FutureBuilder(future:load(),builder:(c,s){if(s.hasError)return Center(child:Text('تعذر تحميل الأدوية: ${s.error}'));if(!s.hasData)return const Center(child:CircularProgressIndicator());final rows=s.data!;if(rows.isEmpty)return const Center(child:Text('لا توجد أدوية مسجلة حتى الآن'));return RefreshIndicator(onRefresh:()async=>setState((){}),child:ListView.builder(itemCount:rows.length,itemBuilder:(c,i){final m=rows[i];final batches=List<Map<String,dynamic>>.from(m['inventory_batches']??[]);final qty=batches.fold<int>(0,(a,b)=>a+(b['quantity'] as int? ??0));final prices=batches.where((b)=>b['quantity']>0).map((b)=>(b['selling_price'] as num?)?.toDouble()).whereType<double>().toList();return ListTile(leading:const CircleAvatar(child:Icon(Icons.medication)),title:Text(m['name']??''),subtitle:Text('${m['generic_name']??''}\n${widget.staff?'الرصيد: $qty':'متاح بالمخزون: $qty'}'),isThreeLine:true,trailing:Text(prices.isEmpty?'غير متاح':money.format(prices.reduce((a,b)=>a<b?a:b))));}));}));
}

class InventoryPage extends StatefulWidget { const InventoryPage({super.key}); @override State<InventoryPage> createState()=>_InventoryPageState(); }
class _InventoryPageState extends State<InventoryPage> {
 Future<List<Map<String,dynamic>>> load() async=>List<Map<String,dynamic>>.from(await db.from('inventory_batches').select('id,batch_number,quantity,purchase_price,selling_price,expiry_date,medicines(name)').order('expiry_date'));
 @override Widget build(BuildContext context)=>FutureBuilder(future:load(),builder:(c,s){if(s.hasError)return Center(child:Text('خطأ: ${s.error}'));if(!s.hasData)return const Center(child:CircularProgressIndicator());return ListView(children:s.data!.map((b)=>ListTile(title:Text(b['medicines']?['name']??'دواء'),subtitle:Text('دفعة ${b['batch_number']} • صلاحية ${b['expiry_date']}'),trailing:Text('كمية ${b['quantity']}'))).toList());});
}

class OrdersPage extends StatefulWidget { const OrdersPage({super.key}); @override State<OrdersPage> createState()=>_OrdersPageState(); }
class OrdersPageState extends State<OrdersPage> {}
class _OrdersPageState extends State<OrdersPage> {
 Future<List<Map<String,dynamic>>> load() async=>List<Map<String,dynamic>>.from(await db.from('orders').select('id,status,total,created_at,customer_id').order('created_at',ascending:false));
 Future<void> status(String id,String value) async { await db.from('orders').update({'status':value}).eq('id',id); setState((){}); }
 @override Widget build(BuildContext context)=>FutureBuilder(future:load(),builder:(c,s){if(s.hasError)return Center(child:Text('خطأ: ${s.error}'));if(!s.hasData)return const Center(child:CircularProgressIndicator());return ListView(children:s.data!.map((o)=>ListTile(title:Text('طلب ${o['id'].toString().substring(0,8)}'),subtitle:Text('${o['status']} • ${money.format(o['total'])}'),trailing:PopupMenuButton<String>(onSelected:(v)=>status(o['id'],v),itemBuilder:(_)=>['confirmed','processing','ready','shipped','completed','cancelled'].map((v)=>PopupMenuItem(value:v,child:Text(v))).toList()))).toList());});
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

class PrescriptionsPage extends StatefulWidget { const PrescriptionsPage({super.key}); @override State<PrescriptionsPage> createState()=>_PrescriptionsPageState(); }
class _PrescriptionsPageState extends State<PrescriptionsPage> {
 Future<List<Map<String,dynamic>>> load() async=>List<Map<String,dynamic>>.from(await db.from('prescriptions').select('id,image_path,notes,status,created_at,customer_id').order('created_at',ascending:false));
 Future<void> review(Map<String,dynamic> p,String decision) async { await db.from('prescriptions').update({'status':decision,'reviewed_by':db.auth.currentUser!.id,'reviewed_at':DateTime.now().toUtc().toIso8601String()}).eq('id',p['id']); await db.from('prescription_reviews').insert({'prescription_id':p['id'],'reviewer_id':db.auth.currentUser!.id,'decision':decision}); setState((){}); }
 @override Widget build(BuildContext context)=>FutureBuilder(future:load(),builder:(c,s){if(s.hasError)return Center(child:Text('خطأ: ${s.error}'));if(!s.hasData)return const Center(child:CircularProgressIndicator());return ListView(children:s.data!.map((p)=>ListTile(title:Text('روشتة ${p['id'].toString().substring(0,8)}'),subtitle:Text('${p['status']} • ${p['notes']??''}'),trailing:Wrap(children:[IconButton(onPressed:()=>review(p,'approved'),icon:const Icon(Icons.check,color:Colors.green)),IconButton(onPressed:()=>review(p,'rejected'),icon:const Icon(Icons.close,color:Colors.red))]))).toList());});
}
