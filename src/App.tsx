import React, { useState, useEffect, useMemo } from 'react';
import { 
  ShoppingBag, 
  ShoppingCart, 
  Search, 
  Menu, 
  X, 
  ChevronRight, 
  ChevronLeft, 
  Plus, 
  Minus, 
  Trash2, 
  CheckCircle2, 
  Clock, 
  Phone, 
  User,
  Tag,
  MapPin, 
  CreditCard, 
  Truck, 
  ShieldCheck, 
  ArrowRight,
  Download,
  FileText,
  RefreshCw,
  Settings,
  LogOut,
  Package,
  Edit,
  Save,
  Image as ImageIcon,
  ImagePlus,
  AlertCircle,
  Bird,
  Upload,
  Layers,
  FileSearch,
  Hash,
  Eye,
  EyeOff,
  Printer,
  BarChart3,
  Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import * as pdfjsLib from 'pdfjs-dist';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// Configure pdfjs worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
import { 
  collection, 
  addDoc, 
  getDoc,
  getDocs, 
  updateDoc, 
  deleteDoc, 
  setDoc,
  doc, 
  query, 
  where, 
  orderBy, 
  onSnapshot,
  limit,
  Timestamp,
  writeBatch
} from 'firebase/firestore';
import { db, auth, loginWithGoogle } from './firebase';
import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';

// --- Types ---

interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  description: string;
  imageUrl: string;
  stock?: number;
  deliveryCharges?: number;
  isDeliveryAvailable?: boolean;
}

interface CartItem extends Product {
  quantity: number;
}

interface Order {
  id: string;
  invoiceNumber?: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: CartItem[];
  totalAmount: number;
  deliveryCharges?: number;
  discount?: number;
  status: 'pending' | 'confirmed' | 'ready_to_ship' | 'shipped' | 'delivered' | 'cancelled';
  timestamp: number;
  paymentReceiptUrl?: string;
  trackingId?: string;
  orderDate?: string;
  paymentMode?: 'paid' | 'credit';
  partyId?: string;
  remarks?: string;
  createdBy?: string;
}

interface Party {
  id: string;
  name: string;
  address: string;
  phone: string;
  balance: number;
  createdAt: number;
}

interface LedgerEntry {
  id: string;
  partyId: string;
  orderId?: string;
  date: number;
  description: string;
  amount: number;
  balanceAfter: number;
  type: 'sale' | 'payment' | 'return';
}

interface ChangeRequest {
  id: string;
  type: 'add' | 'edit' | 'delete';
  targetId?: string;
  data: Partial<Product>;
  requesterUid: string;
  requesterEmail: string;
  status: 'pending' | 'approved' | 'rejected';
  timestamp: number;
}

interface UserProfile {
  uid: string;
  email: string;
  role: 'super_admin' | 'admin' | 'viewer';
}

interface PaymentMethod {
  id: string;
  name: string;
  type: 'EasyPaisa' | 'JazzCash' | 'Bank' | 'AskariBank' | 'Other';
  accountNumber: string;
  iban?: string;
  title: string;
  qrCodeUrl?: string;
}

interface FirestoreErrorInfo {
  error: string;
  operationType: 'create' | 'update' | 'delete' | 'list' | 'get' | 'write';
  path: string | null;
  authInfo: {
    userId: string;
    email: string;
    emailVerified: boolean;
    isAnonymous: boolean;
    providerInfo: { providerId: string; displayName: string; email: string; }[];
  }
}

const handleFirestoreError = (err: any, op: FirestoreErrorInfo['operationType'], path: string | null = null) => {
  if (err instanceof Error && err.message.includes('permission')) {
    const info: FirestoreErrorInfo = {
      error: err.message,
      operationType: op,
      path: path,
      authInfo: {
        userId: auth.currentUser?.uid || 'none',
        email: auth.currentUser?.email || 'none',
        emailVerified: auth.currentUser?.emailVerified || false,
        isAnonymous: auth.currentUser?.isAnonymous || false,
        providerInfo: auth.currentUser?.providerData.map(p => ({ providerId: p.providerId, displayName: p.displayName || '', email: p.email || '' })) || []
      }
    };
    return JSON.stringify(info, null, 2);
  }
  return err instanceof Error ? err.message : String(err);
};

// Helper: Clean undefined values from Firestore payloads
const cleanFirestoreData = (data: any) => {
  const cleaned: any = {};
  Object.keys(data).forEach(key => {
    if (data[key] !== undefined && data[key] !== null) {
      cleaned[key] = data[key];
    }
  });
  return cleaned;
};

// --- Constants ---

const CATEGORIES = ['Airbuds', 'Speakers', 'Accessories', 'Chargers', 'Cables', 'Android Boxes', 'Watches', 'Others'];

const WHATSAPP_LINK = 'https://wa.me/923350666338';
const WHATSAPP_NUMBER = '03350666338';

// --- Components ---

const Logo = () => (
  <div className="flex items-center gap-2">
    <div className="bg-emerald-600 p-2 rounded-xl shadow-lg shadow-emerald-200 relative overflow-hidden group">
      <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-500" />
      <motion.div
        initial={{ x: -150, y: -40, opacity: 0, rotate: -45, scale: 0.3 }}
        animate={{ 
          x: 0, 
          y: 0, 
          opacity: 1, 
          rotate: -12, 
          scale: 1.1 
        }}
        transition={{ 
          duration: 1.8, 
          ease: [0.23, 1, 0.32, 1],
          delay: 0.2
        }}
        className="relative"
      >
        <motion.div
          animate={{ 
            scaleY: [1, 0.6, 1],
            y: [-1, 1, -1]
          }}
          transition={{ 
            duration: 0.25, 
            repeat: 6, // Flap a few times then stop
            ease: "easeInOut"
          }}
        >
          <Bird 
            className="text-white w-6 h-6 transform skew-x-6 opacity-90 transition-transform duration-700 group-hover:rotate-0 group-hover:scale-125" 
            strokeWidth={1.5}
          />
        </motion.div>
      </motion.div>
    </div>
    <div className="flex flex-col -space-y-1">
      <span className="font-extrabold text-xl tracking-tight text-slate-800 font-sans">Tayoor Al-Jannah</span>
      <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-[0.2em] ml-0.5">Traders</span>
    </div>
  </div>
);

const POSCartItem: React.FC<{ item: CartItem, onUpdate: (qty: number) => void, onRemove: () => void }> = ({ item, onUpdate, onRemove }) => (
  <div className="bg-white p-3 rounded-2xl flex items-center justify-between border border-transparent hover:border-slate-200 transition-all group">
    <div className="flex-1 min-w-0">
      <p className="text-sm font-bold text-slate-800 line-clamp-1">{item.name}</p>
      <p className="text-xs font-bold text-emerald-600">Rs {(item.price * item.quantity).toLocaleString()}</p>
    </div>
    <div className="flex items-center gap-3">
      <div className="flex items-center bg-slate-100 rounded-lg p-1">
        <button onClick={() => onUpdate(Math.max(1, item.quantity - 1))} className="p-1 hover:bg-white rounded-md transition-colors"><Minus size={12} /></button>
        <span className="w-8 text-center text-xs font-bold">{item.quantity}</span>
        <button onClick={() => onUpdate(item.quantity + 1)} className="p-1 hover:bg-white rounded-md transition-colors"><Plus size={12} /></button>
      </div>
      <button onClick={onRemove} className="text-slate-300 hover:text-red-500 p-2"><X size={16}/></button>
    </div>
  </div>
);

const App = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [activeTab, setActiveTab] = useState<'home' | 'shop' | 'orders' | 'admin'>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [changeRequests, setChangeRequests] = useState<ChangeRequest[]>([]);

  // Admin Auth States
  const [isAuthorized, setIsAuthorized] = useState(() => 
    localStorage.getItem('admin_id_authorized') === 'true' || 
    auth.currentUser?.email === 'ibne285@gmail.com'
  );
  const [authorizedRole, setAuthorizedRole] = useState<string | null>(() => localStorage.getItem('admin_role'));
  const [authorizedId, setAuthorizedId] = useState<string | null>(() => localStorage.getItem('admin_id'));

  useEffect(() => {
    if (user?.email === 'ibne285@gmail.com') {
      setIsAuthorized(true);
      setAuthorizedRole('super_admin');
      setAuthorizedId('Admin');
      localStorage.setItem('admin_id_authorized', 'true');
      localStorage.setItem('admin_role', 'super_admin');
      localStorage.setItem('admin_id', 'Admin');
    }
  }, [user]);

  useEffect(() => {
    console.log("Auth State Check:", { isAuthorized, authorizedId, authorizedRole, userEmail: user?.email });
  }, [isAuthorized, authorizedId, authorizedRole, user]);

  useEffect(() => {
    const syncSession = async () => {
      if (user && isAuthorized && authorizedRole && authorizedId) {
        try {
          const userRef = doc(db, 'users', user.uid);
          await setDoc(userRef, {
            uid: user.uid,
            email: authorizedId.includes('@') ? authorizedId : `${authorizedId}@admin.portal`,
            role: authorizedRole,
            lastActive: Date.now()
          }, { merge: true });
        } catch (err) {
          console.error("Auto-sync session failed:", err);
        }
      }
    };
    syncSession();
  }, [user, isAuthorized, authorizedRole, authorizedId]);

  const [isAuthSynced, setIsAuthSynced] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const syncAdminSession = async (firebaseUser: any) => {
    if (!firebaseUser || !isAuthorized || !authorizedId || !authorizedRole) return false;
    try {
      const userRef = doc(db, 'users', firebaseUser.uid);
      await setDoc(userRef, {
        uid: firebaseUser.uid,
        email: authorizedId.includes('@') ? authorizedId : `${authorizedId}@admin.portal`,
        role: authorizedRole,
        lastActive: Date.now()
      }, { merge: true });
      setIsAuthSynced(true);
      return true;
    } catch (err) {
      console.error("Session sync failed:", err);
      return false;
    }
  };

  const ensureAuthorizedSession = async () => {
    if (!isAuthorized) throw new Error("App state: User not authorized as admin.");
    
    let currentUser = auth.currentUser;
    if (!currentUser) {
      const { signInAnonymously } = await import('firebase/auth');
      const cred = await signInAnonymously(auth);
      currentUser = cred.user;
    }
    
    if (!isAuthSynced) {
      const success = await syncAdminSession(currentUser);
      if (!success) throw new Error("Critical: Failed to sync administrative permissions with the database.");
      await new Promise(r => setTimeout(r, 800));
    }
    
    return currentUser;
  };

  // Fetch static data
  useEffect(() => {
    const unsubscribeProducts = onSnapshot(collection(db, 'products'), (snapshot) => {
      setProducts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product)));
    }, (err) => console.error("Products listener error:", err));

    const unsubscribeCategories = onSnapshot(collection(db, 'categories'), (snapshot) => {
      const dbCategories = snapshot.docs.map(doc => doc.data().name);
      const merged = Array.from(new Set([...CATEGORIES, ...dbCategories]));
      setCategories(merged);
    }, (err) => {
      console.error("Categories listener error:", err);
      setCategories(CATEGORIES);
    });

    const unsubscribePayments = onSnapshot(collection(db, 'paymentMethods'), (snap) => {
      setPaymentMethods(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as PaymentMethod)));
    });

    return () => {
      unsubscribeProducts();
      unsubscribeCategories();
      unsubscribePayments();
    };
  }, []);

  // Auth Effect
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        if (isAuthorized) await syncAdminSession(u);
        
        const userRef = doc(db, 'users', u.uid);
        onSnapshot(userRef, (docSnap) => {
          if (docSnap.exists()) {
            const profile = { uid: u.uid, ...docSnap.data() } as UserProfile;
            setUserProfile(profile);
            if ((profile.role === 'admin' || profile.role === 'super_admin') && !isAuthorized) {
              setIsAuthorized(true);
              setAuthorizedId(profile.email?.split('@')[0] || 'Admin');
              setAuthorizedRole(profile.role);
              localStorage.setItem('admin_id_authorized', 'true');
            }
          } else {
            const isSuperAdmin = u.email === 'ibne285@gmail.com';
            const initialProfile: any = {
              uid: u.uid,
              email: u.email,
              role: isSuperAdmin ? 'super_admin' : 'viewer'
            };
            setDoc(userRef, initialProfile).catch(console.error);
            setUserProfile(initialProfile);
          }
        });
      } else {
        setIsAuthSynced(false);
        // Background anonymous login attempt
        const triggerAnon = async () => {
          try {
            const { signInAnonymously } = await import('firebase/auth');
            await signInAnonymously(auth);
          } catch (e: any) {
            if (e.code === 'auth/admin-restricted-operation') {
              console.warn("Anonymous sign-in is disabled in Firebase Console. Customers will browse as unauthenticated.");
            } else {
              console.error("Anon login failed:", e);
            }
          }
        };
        triggerAnon();
        setUserProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribeAuth();
  }, [isAuthorized]);

  // Separate Effect for Orders & Requests listener to restart on profile changes
  useEffect(() => {
    let unsubscribeOrders = () => {};
    let unsubscribeRequests = () => {};

    const isMainAdmin = user?.email === 'ibne285@gmail.com';
    const hasAdminAccess = isAuthorized || isMainAdmin || userProfile?.role === 'admin' || userProfile?.role === 'super_admin';

    // Only start listeners if user is authenticated (even anonymously) 
    // to satisfy Firestore security rules 'isSignedIn()' check.
    if (user) {
      const qOrders = query(collection(db, 'orders'), orderBy('timestamp', 'desc'), limit(500));
      unsubscribeOrders = onSnapshot(qOrders, (snapshot) => {
        const fetchedOrders = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order));
        console.log(`Fetched ${fetchedOrders.length} orders`);
        setOrders(fetchedOrders);
      }, (err) => {
        console.error("Orders listener error:", err);
      });

      if (hasAdminAccess) {
        const qReq = query(collection(db, 'change_requests'), orderBy('timestamp', 'desc'));
        unsubscribeRequests = onSnapshot(qReq, (snap) => {
          setChangeRequests(snap.docs.map(d => ({ id: d.id, ...d.data() } as ChangeRequest)));
        }, (err) => console.error("Requests restricted:", err));
      }
    }

    return () => {
      unsubscribeOrders();
      unsubscribeRequests();
    };
  }, [userProfile?.role, user?.uid, isAuthorized, authorizedRole]);

  // Cart logic
  const addToCart = (product: Product) => {
    if (product.stock === 0) {
      alert("This product is currently out of stock.");
      return;
    }
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { ...product, quantity: 1, deliveryCharges: product.deliveryCharges || 0 }];
    });
    setIsCartOpen(true);
  };

  const removeFromCart = (id: string) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const cartSubtotal = useMemo(() => cart.reduce((sum, item) => sum + (item.price * item.quantity), 0), [cart]);
  const cartDeliveryTotal = useMemo(() => cart.reduce((sum, item) => sum + ((item.deliveryCharges || 0) * item.quantity), 0), [cart]);
  const cartTotal = cartSubtotal + cartDeliveryTotal;

  // Filtered products
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                           p.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [products, searchQuery, selectedCategory]);

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-emerald-100 selection:text-emerald-900">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200 px-4 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <button onClick={() => setActiveTab('home')} className="hover:opacity-80 transition-opacity">
            <Logo />
          </button>

          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <button onClick={() => setActiveTab('home')} className={activeTab === 'home' ? 'text-emerald-600' : 'hover:text-emerald-600'}>Home</button>
            <button onClick={() => setActiveTab('shop')} className={activeTab === 'shop' ? 'text-emerald-600' : 'hover:text-emerald-600'}>Products</button>
            <button onClick={() => setActiveTab('orders')} className={activeTab === 'orders' ? 'text-emerald-600' : 'hover:text-emerald-600'}>Track Order</button>
          </div>

          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsCartOpen(true)}
              className="relative p-2 bg-slate-100 rounded-full hover:bg-slate-200 transition-colors"
            >
              <ShoppingCart size={20} className="text-slate-700" />
              {cart.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-emerald-600 text-white text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full border-2 border-white">
                  {cart.reduce((sum, i) => sum + i.quantity, 0)}
                </span>
              )}
            </button>
            <button 
              onClick={() => setActiveTab('admin')}
              className="p-2 bg-slate-100 rounded-full hover:bg-slate-200 transition-colors"
            >
              <Settings size={20} className="text-slate-700" />
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        {activeTab === 'home' && (
          <HomeView 
            products={products} 
            onShopNow={() => setActiveTab('shop')} 
            onAddToCart={addToCart}
          />
        )}
        {activeTab === 'shop' && (
          <ShopView 
            products={filteredProducts} 
            categories={categories}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            selectedCategory={selectedCategory}
            setSelectedCategory={setSelectedCategory}
            onAddToCart={addToCart}
          />
        )}
        {activeTab === 'orders' && <OrdersView orders={orders} />}
        {activeTab === 'admin' && (
          <AdminView 
            products={products} 
            categories={categories} 
            orders={orders} 
            setOrders={setOrders}
            user={user} 
            userProfile={userProfile}
            changeRequests={changeRequests}
            paymentMethods={paymentMethods}
            isAuthorized={isAuthorized}
            setIsAuthorized={setIsAuthorized}
            authorizedRole={authorizedRole}
            setAuthorizedRole={setAuthorizedRole}
            authorizedId={authorizedId}
            setAuthorizedId={setAuthorizedId}
            setUserProfile={setUserProfile}
            ensureAuthorizedSession={ensureAuthorizedSession}
          />
        )}
      </main>

      {/* Cart Drawer */}
      <CartDrawer 
        isOpen={isCartOpen} 
        onClose={() => setIsCartOpen(false)} 
        cart={cart}
        setCart={setCart}
        updateQuantity={updateQuantity}
        removeFromCart={removeFromCart}
        subtotal={cartSubtotal}
        deliveryTotal={cartDeliveryTotal}
        total={cartTotal}
        onCheckout={() => {
          setIsCartOpen(false);
          setActiveTab('shop'); 
        }}
        paymentMethods={paymentMethods}
      />

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-12 px-4 mt-20">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-12">
          <div className="space-y-4">
            <Logo />
            <p className="text-slate-500 text-sm leading-relaxed">
              Premium Audionic products and mobile accessories at the best prices. 
              Quality guaranteed with fast delivery across Pakistan.
            </p>
          </div>
          <div className="space-y-4">
            <h4 className="font-bold text-slate-800">Quick Links</h4>
            <ul className="space-y-2 text-sm text-slate-600">
              <li><button onClick={() => setActiveTab('home')} className="hover:text-emerald-600">Home</button></li>
              <li><button onClick={() => setActiveTab('shop')} className="hover:text-emerald-600">Products</button></li>
              <li><button onClick={() => setActiveTab('orders')} className="hover:text-emerald-600">Track Order</button></li>
            </ul>
          </div>
          <div className="space-y-4">
            <h4 className="font-bold text-slate-800">Contact Us</h4>
            <div className="flex items-center gap-3 text-sm text-slate-600">
              <Phone size={16} className="text-emerald-600" />
              <span>+92 335 0666338</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-slate-600">
              <MapPin size={16} className="text-emerald-600" />
              <span>Tayoor Al-Jannah Traders, Pakistan</span>
            </div>
            <a 
              href={WHATSAPP_LINK} 
              target="_blank" 
              rel="noreferrer"
              className="inline-flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100"
            >
              <Phone size={16} />
              Chat on WhatsApp
            </a>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-12 pt-8 border-t border-slate-100 text-center text-slate-400 text-xs">
          © 2026 Tayoor Al-Jannah Traders. All rights reserved.
        </div>
      </footer>
    </div>
  );
};

// --- Sub-Views ---

const HomeView = ({ products, onShopNow, onAddToCart }: { products: Product[], onShopNow: () => void, onAddToCart: (p: Product) => void }) => {
  const featured = products.slice(0, 4);

  return (
    <div className="space-y-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-emerald-900 rounded-[2rem] p-8 md:p-16 text-white">
        <div className="relative z-10 max-w-2xl space-y-6">
          <motion.span 
            initial={{ opacity: 0, x: -100 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 1, delay: 0.5 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 bg-emerald-800/50 backdrop-blur-sm rounded-full text-xs font-bold tracking-wider uppercase border border-emerald-700/50 shadow-xl"
          >
            <motion.div
              initial={{ x: -300, y: -100, rotate: -40, scale: 0.1, opacity: 0 }}
              animate={{ x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }}
              transition={{ 
                duration: 2.5,
                ease: [0.16, 1, 0.3, 1],
                delay: 0.8
              }}
              className="relative"
            >
              <motion.div
                animate={{ 
                  scaleY: [1, 0.5, 1],
                  y: [-2, 2, -2]
                }}
                transition={{ 
                  duration: 0.2, 
                  repeat: 12, 
                  ease: "easeInOut" 
                }}
              >
                <Bird size={14} className="text-emerald-400" />
              </motion.div>
            </motion.div>
            Welcome to Tayoor Al Jannah Traders
          </motion.span>
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-4xl md:text-6xl font-black leading-tight tracking-tighter"
          >
            Premium Sound <br /> 
            <span className="text-emerald-400 bg-clip-text">Redefined.</span>
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-emerald-100/90 text-lg md:text-xl leading-relaxed max-w-xl"
          >
            Discover the latest <strong className="text-white font-bold">Audionic & Danny</strong> Airbuds, Speakers, and premium mobile accessories. 
            Quality sound, affordable prices, and guaranteed satisfaction.
          </motion.p>
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="flex flex-wrap gap-4 pt-4"
          >
            <button 
              onClick={onShopNow}
              className="bg-white text-emerald-900 px-8 py-4 rounded-2xl font-bold hover:bg-emerald-50 transition-all shadow-xl shadow-emerald-950/20 flex items-center gap-2 group"
            >
              Shop Collection
              <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
            </button>
            <a 
              href={WHATSAPP_LINK}
              target="_blank"
              rel="noreferrer"
              className="bg-emerald-800 text-white px-8 py-4 rounded-2xl font-bold hover:bg-emerald-700 transition-all flex items-center gap-2"
            >
              WhatsApp Us
            </a>
          </motion.div>
        </div>

        {/* Decorative elements */}
        <div className="absolute top-0 right-0 w-1/2 h-full opacity-10 pointer-events-none">
          <ShoppingBag className="w-full h-full text-white" />
        </div>
      </section>

      {/* Features */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {[
          { icon: <Truck className="w-8 h-8 text-emerald-600" />, title: 'Fast Delivery', desc: 'Via PostEx across Pakistan' },
          { icon: <ShieldCheck className="w-8 h-8 text-emerald-600" />, title: 'Secure Payment', desc: 'Advance payment verified' },
          { icon: <CheckCircle2 className="w-8 h-8 text-emerald-600" />, title: 'Quality Check', desc: 'Video sent before packing' }
        ].map((f, i) => (
          <div key={i} className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-shadow space-y-4">
            <div className="bg-emerald-50 w-16 h-16 rounded-2xl flex items-center justify-center">
              {f.icon}
            </div>
            <h3 className="font-bold text-xl text-slate-800">{f.title}</h3>
            <p className="text-slate-500 text-sm">{f.desc}</p>
          </div>
        ))}
      </section>

      {/* Featured Products */}
      <section className="space-y-8">
        <div className="flex items-center justify-between">
          <h2 className="text-3xl font-bold text-slate-800">Featured Products</h2>
          <button onClick={onShopNow} className="text-emerald-600 font-bold flex items-center gap-1 hover:gap-2 transition-all">
            View All <ChevronRight size={20} />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {featured.map(p => (
            <ProductCard key={p.id} product={p} onAddToCart={onAddToCart} />
          ))}
        </div>
      </section>
    </div>
  );
};

const ShopView = ({ 
  products, 
  categories,
  searchQuery, 
  setSearchQuery, 
  selectedCategory, 
  setSelectedCategory,
  onAddToCart 
}: { 
  products: Product[], 
  categories: string[],
  searchQuery: string, 
  setSearchQuery: (s: string) => void,
  selectedCategory: string,
  setSelectedCategory: (s: string) => void,
  onAddToCart: (p: Product) => void
}) => {
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  // Group products by category for catalog view
  const groupedProducts = useMemo(() => {
    const groups: { [key: string]: Product[] } = {};
    const filtered = products.filter(p => {
      const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          p.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });

    filtered.forEach(p => {
      groups[p.category] = (groups[p.category] || []);
      groups[p.category].push(p);
    });
    return groups;
  }, [products, searchQuery, selectedCategory]);

  return (
    <div className="space-y-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <h2 className="text-3xl font-bold text-slate-800">Our Catalog</h2>
        
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="text"
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all w-full sm:w-64"
            />
          </div>
          <select 
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
          >
            <option value="All">All Categories</option>
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>

      {Object.keys(groupedProducts).length === 0 ? (
        <div className="text-center py-20 bg-white rounded-[2rem] border border-dashed border-slate-200">
          <div className="bg-slate-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4">
            <Search size={32} className="text-slate-300" />
          </div>
          <h3 className="text-xl font-bold text-slate-800">No products found</h3>
          <p className="text-slate-500">Try adjusting your search or category filter.</p>
        </div>
      ) : (
        <div className="space-y-12">
          {Object.entries(groupedProducts).map(([category, items]) => {
            const productItems = items as Product[];
            return (
              <div key={category} className="space-y-6">
                <div className="flex items-center gap-4">
                  <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                    <div className="w-1.5 h-6 bg-emerald-600 rounded-full" />
                    {category}
                    <span className="text-xs font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full ml-1">{productItems.length}</span>
                  </h3>
                  <div className="flex-1 border-b border-slate-100" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {productItems.map(p => (
                    <ProductCard key={p.id} product={p} onAddToCart={onAddToCart} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* PDF Table Section removed from ShopView */}
    </div>
  );
};

const ProductCard: React.FC<{ product: Product, onAddToCart: (p: Product) => void }> = ({ product, onAddToCart }) => {
  return (
    <motion.div 
      whileHover={{ y: -5 }}
      className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden group flex flex-col h-full"
    >
      <div className="relative aspect-square overflow-hidden bg-slate-50">
        <img 
          src={product.imageUrl || 'https://picsum.photos/seed/product/400/400'} 
          alt={product.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
        />
        <div className="absolute top-3 left-3 flex flex-col gap-2">
          <span className="bg-white/90 backdrop-blur-sm px-3 py-1 rounded-full text-[10px] font-bold text-slate-600 shadow-sm uppercase tracking-wider">
            {product.category}
          </span>
          {(product.stock || 0) <= 0 ? (
            <span className="bg-red-500 text-white px-3 py-1 rounded-full text-[10px] font-bold shadow-sm uppercase tracking-wider">
              Out of Stock
            </span>
          ) : (
            <>
              {product.stock !== undefined && product.stock <= 5 && (
                <span className="bg-amber-500 text-white px-3 py-1 rounded-full text-[10px] font-bold shadow-sm uppercase tracking-wider">
                  Only {product.stock} left
                </span>
              )}
              {product.deliveryCharges === 0 && (
                <span className="bg-emerald-500 text-white px-3 py-1 rounded-full text-[10px] font-bold shadow-sm uppercase tracking-wider animate-pulse">
                  Free Delivery
                </span>
              )}
            </>
          )}
        </div>
      </div>
      
      <div className="p-5 flex flex-col flex-1 space-y-3">
        <div className="flex-1">
          <h3 className="font-bold text-slate-800 line-clamp-1 group-hover:text-emerald-600 transition-colors uppercase text-sm">{product.name}</h3>
          <p className="text-slate-500 text-xs line-clamp-2 mt-1 leading-relaxed">{product.description}</p>
        </div>

        {product.isDeliveryAvailable === false && (product.stock || 0) > 0 && (
          <div className="bg-orange-50 p-2 rounded-xl border border-orange-100">
            <p className="text-[9px] font-bold text-orange-700 leading-tight">
              Stock not available for delivery. Contact on WhatsApp or call 0335066638
            </p>
          </div>
        )}
        
        <div className="flex items-center justify-between pt-2">
          <div className="text-lg font-bold text-slate-900 leading-none">
            <span className="text-[10px] text-slate-400 font-normal uppercase block mb-0.5">Price</span>
            <span className="text-xs text-slate-400 font-normal mr-0.5">Rs.</span>
            {(product.price || 0).toLocaleString()}
          </div>
          <button 
            onClick={() => onAddToCart(product)}
            disabled={(product.stock || 0) <= 0 || product.isDeliveryAvailable === false}
            className={`p-2.5 rounded-xl transition-all shadow-lg active:scale-95 flex items-center gap-2 ${
              (product.stock || 0) <= 0 || product.isDeliveryAvailable === false
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed shadow-none' 
                : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-100'
            }`}
          >
            {(product.stock || 0) <= 0 ? <X size={18} /> : product.isDeliveryAvailable === false ? <Phone size={14} /> : <Plus size={18} />}
          </button>
        </div>
      </div>
    </motion.div>
  );
};

const CartDrawer = ({ 
  isOpen, 
  onClose, 
  cart, 
  setCart,
  updateQuantity, 
  removeFromCart, 
  subtotal, 
  deliveryTotal, 
  total, 
  onCheckout,
  paymentMethods 
}: { 
  isOpen: boolean, 
  onClose: () => void, 
  cart: CartItem[], 
  setCart: React.Dispatch<React.SetStateAction<CartItem[]>>,
  updateQuantity: (id: string, d: number) => void, 
  removeFromCart: (id: string) => void, 
  subtotal: number, 
  deliveryTotal: number, 
  total: number, 
  onCheckout: () => void,
  paymentMethods: PaymentMethod[]
}) => {
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[60]"
          />
          <motion.div 
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed top-0 right-0 h-full w-full max-w-md bg-white shadow-2xl z-[70] flex flex-col"
          >
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-emerald-50 p-2 rounded-xl">
                  <ShoppingCart className="text-emerald-600" size={20} />
                </div>
                <h2 className="text-xl font-bold text-slate-800">Your Cart</h2>
              </div>
              <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center space-y-4">
                  <div className="bg-slate-50 w-20 h-20 rounded-full flex items-center justify-center">
                    <ShoppingBag size={32} className="text-slate-300" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-800">Cart is empty</h3>
                  <p className="text-slate-500 text-sm">Add some premium products to get started!</p>
                  <button 
                    onClick={onClose}
                    className="bg-emerald-600 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-emerald-700 transition-all"
                  >
                    Start Shopping
                  </button>
                </div>
              ) : (
                <>
                  {!isCheckingOut ? (
                    cart.map(item => (
                      <div key={item.id} className="flex gap-4 group">
                        <div className="w-20 h-20 bg-slate-50 rounded-2xl overflow-hidden flex-shrink-0">
                          <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        </div>
                        <div className="flex-1 space-y-1">
                          <h4 className="font-bold text-slate-800 text-sm line-clamp-1">{item.name}</h4>
                          <p className="text-emerald-600 font-bold text-sm">Rs. {(item.price || 0).toLocaleString()}</p>
                          <div className="flex items-center gap-3 pt-2">
                            <div className="flex items-center bg-slate-100 rounded-lg p-1">
                              <button onClick={() => updateQuantity(item.id, -1)} className="p-1 hover:bg-white rounded-md transition-colors"><Minus size={14} /></button>
                              <span className="w-8 text-center text-xs font-bold">{item.quantity}</span>
                              <button onClick={() => updateQuantity(item.id, 1)} className="p-1 hover:bg-white rounded-md transition-colors"><Plus size={14} /></button>
                            </div>
                            <button onClick={() => removeFromCart(item.id)} className="text-slate-400 hover:text-red-500 transition-colors">
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <CheckoutForm 
                      cart={cart} 
                      setCart={setCart}
                      subtotal={subtotal}
                      deliveryTotal={deliveryTotal}
                      total={total} 
                      onBack={() => setIsCheckingOut(false)} 
                      paymentMethods={paymentMethods}
                      onSuccess={() => {
                        setCart([]); 
                        setIsCheckingOut(false);
                        onClose();
                      }}
                    />
                  )}
                </>
              )}
            </div>

            {cart.length > 0 && !isCheckingOut && (
              <div className="p-6 border-t border-slate-100 bg-slate-50/50 space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500 font-medium">Subtotal</span>
                    <span className="text-slate-800 font-bold">Rs. {(subtotal || 0).toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500 font-medium">Delivery Charges</span>
                    {deliveryTotal === 0 ? (
                      <span className="text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded text-[10px] animate-pulse">FREE DELIVERY!</span>
                    ) : (
                      <span className="text-slate-800 font-bold">Rs. {deliveryTotal.toLocaleString()}</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                    <span className="text-slate-800 font-bold">Grand Total</span>
                    <span className="text-xl font-bold text-emerald-600">Rs. {total.toLocaleString()}</span>
                  </div>
                </div>
                <button 
                  onClick={() => setIsCheckingOut(true)}
                  className="w-full bg-emerald-600 text-white py-4 rounded-2xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100 flex items-center justify-center gap-2"
                >
                  Proceed to Checkout
                  <ArrowRight size={20} />
                </button>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

const CheckoutForm = ({ 
  cart, 
  setCart, 
  subtotal, 
  deliveryTotal, 
  total, 
  onBack, 
  onSuccess,
  paymentMethods 
}: { 
  cart: CartItem[], 
  setCart: React.Dispatch<React.SetStateAction<CartItem[]>>, 
  subtotal: number,
  deliveryTotal: number,
  total: number, 
  onBack: () => void, 
  onSuccess: () => void,
  paymentMethods: PaymentMethod[]
}) => {
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    address: ''
  });
  const [receipt, setReceipt] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // 700KB limit to account for Base64 overhead (1MB Firestore limit)
      if (file.size > 700 * 1024) { 
        alert('File size too large. Please upload an image smaller than 700KB.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setReceipt(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.phone || !formData.address) {
      alert('Please fill all fields');
      return;
    }

    setIsSubmitting(true);
    try {
      const orderData = {
        customerName: formData.name,
        customerPhone: formData.phone,
        customerAddress: formData.address,
        items: cart.map(item => ({
          id: item.id,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          imageUrl: item.imageUrl
        })),
        totalAmount: total,
        deliveryCharges: deliveryTotal,
        status: 'pending',
        timestamp: Date.now(),
        paymentReceiptUrl: receipt || null
      };

      // Step 1: Create Order
      let docRef;
      try {
        docRef = await addDoc(collection(db, 'orders'), orderData);
      } catch (orderErr) {
        console.error("Order creation failed:", orderErr);
        throw new Error(`ORDER_FAILED: ${handleFirestoreError(orderErr, 'create', 'orders')}`);
      }
      
      // Step 2: Deduct Stock (Try-catch per item so one failure doesn't block the whole success UI)
      for (const item of cart) {
        try {
          const prDoc = doc(db, 'products', item.id);
          const pSnap = await getDoc(prDoc);
          if (pSnap.exists()) {
            const oldSt = pSnap.data().stock || 0;
            await updateDoc(prDoc, { stock: Math.max(0, oldSt - item.quantity) });
          }
        } catch (stockErr) {
          console.warn(`Stock deduction failed for item ${item.id}:`, stockErr);
          // We don't throw here so the customer doesn't see a "Failure" after the order was already saved
        }
      }

      const orderId = docRef.id.slice(-6).toUpperCase();
      
      const deliveryText = deliveryTotal === 0 ? '*FREE*' : `Rs. ${deliveryTotal.toLocaleString()}`;
      const whatsappMsg = `Assalam-o-Alaikum! I have placed an order on Tayoor Al-Jannah Traders.\n\n*Order ID:* ${orderId}\n*Name:* ${formData.name}\n*Subtotal:* Rs. ${subtotal.toLocaleString()}\n*Delivery:* ${deliveryText}\n*Grand Total:* Rs. ${total.toLocaleString()}\n\nPlease confirm my order. I have uploaded the payment receipt.`;
      const encodedMsg = encodeURIComponent(whatsappMsg);
      const whatsappUrl = `https://wa.me/923350666338?text=${encodedMsg}`;

      alert(`Order placed successfully! (Order ID: ${orderId})\n\nYou will now be redirected to WhatsApp to confirm your order.`);
      setCart([]); // Clear cart after success
      window.open(whatsappUrl, '_blank');
      onSuccess();
    } catch (err: any) {
      console.error("Checkout submission failed:", err);
      let errorMessage = err.message;
      
      if (errorMessage.startsWith('ORDER_FAILED:')) {
        const jsonPart = errorMessage.replace('ORDER_FAILED: ', '');
        try {
          const parsed = JSON.parse(jsonPart);
          errorMessage = parsed.error;
        } catch (e) {
          errorMessage = jsonPart;
        }
      }

      if (errorMessage.includes('permission-denied') || errorMessage.includes('Missing or insufficient permissions')) {
        errorMessage = "Permission denied. Please check your internet or try again.";
      } else if (errorMessage.includes('quota-exceeded')) {
        errorMessage = "Database quota exceeded. Please try again later.";
      }
      
      alert(`FAILED TO PLACE ORDER: ${errorMessage}\n\nIf the problem persists, please contact us on WhatsApp at 03350666338.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <button onClick={onBack} className="flex items-center gap-2 text-slate-500 text-sm font-medium hover:text-emerald-600 transition-colors">
        <ChevronLeft size={16} /> Back to Cart
      </button>
      
      <div className="space-y-4">
        <h3 className="text-lg font-bold text-slate-800">Checkout Details</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Full Name</label>
            <input 
              required
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
              placeholder="Enter your name"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Phone Number</label>
            <input 
              required
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
              placeholder="03xx xxxxxxx"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Delivery Address</label>
            <textarea 
              required
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all min-h-[100px]"
              placeholder="Enter your complete address"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Payment Receipt (Screenshot)</label>
            <div className="flex flex-col gap-2">
              <input 
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100"
              />
              {receipt && (
                <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-slate-200">
                  <img src={receipt} alt="Receipt preview" className="w-full h-full object-cover" />
                  <button 
                    type="button"
                    onClick={() => setReceipt(null)}
                    className="absolute top-0 right-0 bg-red-500 text-white p-1 rounded-bl-lg"
                  >
                    <X size={12} />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="bg-emerald-50 p-6 rounded-[2rem] border border-emerald-100 space-y-4">
            <h4 className="font-black text-emerald-900 text-sm flex items-center gap-2 uppercase tracking-widest leading-none">
              <CreditCard size={18} strokeWidth={2.5} /> Payment Instructions
            </h4>
            <div className="flex flex-col gap-1">
              <p className="text-emerald-800 text-xs font-bold leading-relaxed">
                Transfer <span className="text-emerald-600 bg-white px-2 py-0.5 rounded shadow-sm text-sm">Rs. {(total || 0).toLocaleString()}</span> to any account below.
              </p>
              <p className="text-[10px] text-emerald-600/70 font-medium">Please upload the screenshot after successful transfer.</p>
            </div>
            
            <div className="grid grid-cols-1 gap-3">
              {paymentMethods.length > 0 ? paymentMethods.map(m => (
                <div key={m.id} className="bg-white/80 backdrop-blur-sm p-4 rounded-2xl border border-emerald-200/50 space-y-3 shadow-sm hover:shadow-md transition-all">
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest ${
                        m.type === 'Bank' ? 'bg-indigo-100 text-indigo-600' : 
                        m.type === 'EasyPaisa' ? 'bg-emerald-100 text-emerald-600' : 
                        m.type === 'JazzCash' ? 'bg-red-100 text-red-600' : 'bg-slate-200 text-slate-600'
                      }`}>
                        {m.type}
                      </span>
                      <p className="text-lg font-black text-slate-900 tracking-tight leading-none pt-1">{m.accountNumber}</p>
                    </div>
                    {m.qrCodeUrl && (
                      <div className="w-12 h-12 bg-white rounded-lg border border-emerald-100 p-0.5 overflow-hidden flex-shrink-0">
                        <img src={m.qrCodeUrl} alt="QR" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                      </div>
                    )}
                  </div>
                  
                  <div className="flex flex-wrap gap-x-4 gap-y-1 items-center pt-1">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Title:</span>
                      <span className="text-[10px] font-black text-slate-700 ml-1 uppercase">{m.title}</span>
                    </div>
                    {m.iban && (
                      <div className="w-full mt-1 pt-1 border-t border-emerald-50">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">IBAN:</span>
                        <span className="text-[9px] font-mono font-bold text-slate-700 ml-1 break-all uppercase">{m.iban}</span>
                      </div>
                    )}
                  </div>
                </div>
              )) : (
                <div className="text-center py-6 bg-white/50 rounded-2xl border border-dashed border-emerald-200">
                  <p className="text-[10px] text-emerald-700 font-black uppercase tracking-widest opacity-60">No payment options available</p>
                </div>
              )}
            </div>
          </div>

          <div className="text-center space-y-2">
            <button 
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-emerald-600 text-white py-4 rounded-2xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100 disabled:opacity-50"
            >
              {isSubmitting ? 'Processing...' : 'Place Order'}
            </button>
            <p className="text-[10px] text-slate-400 font-medium">
              * After clicking, you will be redirected to WhatsApp to finalize your order.
            </p>
          </div>
        </form>
      </div>
    </div>
  );
};

const OrdersView = ({ orders }: { orders: Order[] }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [myOrders, setMyOrders] = useState<Order[]>([]);

  const handleSearch = async () => {
    if (!searchQuery) return;
    const q = searchQuery.trim().toUpperCase();
    
    try {
      // Try searching by ID first (exact match)
      const orderById = orders.find(o => o.id.toUpperCase() === q || o.id.slice(-6).toUpperCase() === q);
      if (orderById) {
        setMyOrders([orderById]);
        return;
      }

      // If not found in the local 10, or if searching by phone/tracking, do a real query
      const ordersRef = collection(db, 'orders');
      let filtered: Order[] = [];

      // Search by Phone
      const qPhone = query(ordersRef, where('customerPhone', '==', searchQuery.trim()));
      const phoneSnap = await getDocs(qPhone);
      phoneSnap.forEach(doc => filtered.push({ id: doc.id, ...doc.data() } as Order));

      // Search by Tracking ID
      const qTrack = query(ordersRef, where('trackingId', '==', q));
      const trackSnap = await getDocs(qTrack);
      trackSnap.forEach(doc => {
        if (!filtered.find(f => f.id === doc.id)) {
          filtered.push({ id: doc.id, ...doc.data() } as Order);
        }
      });

      setMyOrders(filtered.sort((a, b) => b.timestamp - a.timestamp));
    } catch (err) {
      console.error("Search error:", err);
      alert("Error searching for orders. Please try again.");
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm space-y-6">
        <div className="flex items-center gap-3">
          <div className="bg-emerald-50 p-2 rounded-xl">
            <Truck className="text-emerald-600" size={24} />
          </div>
          <h2 className="text-2xl font-bold text-slate-800">Track Your Order</h2>
        </div>
        <p className="text-slate-500 text-sm">Enter your Phone Number or Tracking ID to see your order status.</p>
        <div className="flex gap-3">
          <input 
            type="text"
            placeholder="Phone Number or Tracking ID"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
          />
          <button 
            onClick={handleSearch}
            className="bg-emerald-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100"
          >
            Track Now
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {(myOrders || []).length === 0 ? (
          searchQuery && <div className="text-center py-12 text-slate-400">No orders found for this search.</div>
        ) : (
          (myOrders || []).map(order => (
            <OrderCard key={order.id} order={order} />
          ))
        )}
      </div>
    </div>
  );
};

const OrderCard: React.FC<{ order: Order }> = ({ order }) => {
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [isEditing, setIsEditing] = useState(false);
  const [editedItems, setEditedItems] = useState<CartItem[]>(order.items || []);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      const elapsed = Date.now() - order.timestamp;
      const remaining = Math.max(0, 7200000 - elapsed); // 2 hours
      setTimeLeft(remaining);
      if (remaining <= 0 && isEditing) setIsEditing(false);
    }, 1000);
    return () => clearInterval(timer);
  }, [order.timestamp, isEditing]);

  // Sync edited items if order changes
  useEffect(() => {
    setEditedItems(order.items || []);
  }, [order.items]);

  const formatTime = (ms: number) => {
    const hours = Math.floor(ms / 3600000);
    const mins = Math.floor((ms % 3600000) / 60000);
    const secs = Math.floor((ms % 60000) / 1000);
    return `${hours}h ${mins}m ${secs}s`;
  };

  const handleCancel = async () => {
    if (!window.confirm('Are you sure you want to cancel this order?')) return;
    try {
      await updateDoc(doc(db, 'orders', order.id), { status: 'cancelled' });
      alert('Order cancelled successfully.');
    } catch (err) {
      alert('Failed to cancel order.');
    }
  };

  const updateEditedQuantity = (id: string, delta: number) => {
    setEditedItems(prev => prev.map(item => {
      if (item.id === id) {
        return { ...item, quantity: Math.max(1, item.quantity + delta) };
      }
      return item;
    }));
  };

  const removeItemFromEdited = (id: string) => {
    if (editedItems.length <= 1) {
      alert('Order must have at least one item. Use "Cancel Order" instead.');
      return;
    }
    setEditedItems(prev => prev.filter(item => item.id !== id));
  };

  const handleSaveModification = async () => {
    setIsSaving(true);
    try {
      const subtotal = editedItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
      const delivery = order.deliveryCharges || 0;
      await updateDoc(doc(db, 'orders', order.id), {
        items: editedItems,
        totalAmount: subtotal + delivery
      });
      setIsEditing(false);
      alert('Order updated successfully!');
    } catch (err) {
      alert('Failed to update order.');
    } finally {
      setIsSaving(false);
    }
  };

  const currentTotal = isEditing 
    ? editedItems.reduce((sum, item) => sum + (item.price * item.quantity), 0) + (order.deliveryCharges || 0)
    : order.totalAmount;

  return (
    <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Order ID: {order.id.slice(-6)}</span>
          <h4 className="font-bold text-slate-800">
            {new Date(order.timestamp).toLocaleString(undefined, { 
              dateStyle: 'medium',
              timeStyle: 'short'
            })}
          </h4>
        </div>
        <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
          order.status === 'delivered' ? 'bg-emerald-50 text-emerald-600' :
          order.status === 'confirmed' ? 'bg-blue-50 text-blue-600' :
          order.status === 'ready_to_ship' ? 'bg-indigo-50 text-indigo-600' :
          order.status === 'shipped' ? 'bg-purple-50 text-purple-600' :
          order.status === 'cancelled' ? 'bg-red-50 text-red-600' :
          'bg-amber-50 text-amber-600'
        }`}>
          {order.status === 'pending' ? '⏳ Pending' : 
           order.status === 'confirmed' ? '✅ Confirmed' :
           order.status === 'ready_to_ship' ? '📦 Ready to Ship' :
           order.status === 'shipped' ? '🚚 Shipped' :
           order.status === 'delivered' ? '🏁 Delivered' :
           '❌ Cancelled'}
        </span>
      </div>

      <div className="divide-y divide-slate-50">
        {(isEditing ? editedItems : (order.items || [])).map((item, i) => (
          <div key={i} className="py-3 flex items-center justify-between text-sm">
            <div className="flex items-center gap-3">
              {isEditing && (
                <button 
                  onClick={() => removeItemFromEdited(item.id)}
                  className="text-red-400 hover:text-red-600 transition-colors"
                >
                  <Trash2 size={14} />
                </button>
              )}
              <span className="text-slate-600 font-medium">{item.name}</span>
            </div>
            
            <div className="flex items-center gap-4">
              {isEditing ? (
                <div className="flex items-center bg-slate-100 rounded-lg p-1">
                  <button onClick={() => updateEditedQuantity(item.id, -1)} className="p-1 hover:bg-white rounded-md transition-colors"><Minus size={12} /></button>
                  <span className="w-8 text-center text-xs font-bold">{item.quantity}</span>
                  <button onClick={() => updateEditedQuantity(item.id, 1)} className="p-1 hover:bg-white rounded-md transition-colors"><Plus size={12} /></button>
                </div>
              ) : (
                <span className="text-slate-400 font-bold text-xs">x{item.quantity}</span>
              )}
              <span className="font-bold text-slate-800 w-20 text-right">Rs. {( (item.price || 0) * (item.quantity || 0) ).toLocaleString()}</span>
            </div>
          </div>
        ))}
        {/* Delivery Charges display */}
        <div className="py-3 flex justify-between text-sm text-slate-500">
          <span>Delivery Charges</span>
          { (order.deliveryCharges || 0) === 0 ? (
            <span className="text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded text-[10px]">FREE DELIVERY</span>
          ) : (
            <span className="font-bold text-slate-800">Rs. {(order.deliveryCharges || 0).toLocaleString()}</span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-slate-50">
        <span className="font-bold text-slate-800">Total Amount</span>
        <span className="text-lg font-bold text-emerald-600">Rs. {(currentTotal || 0).toLocaleString()}</span>
      </div>

      {order.trackingId && (
        <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-white p-2 rounded-xl">
              <Truck className="text-emerald-600" size={18} />
            </div>
            <div>
              <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Tracking ID</p>
              <p className="text-sm font-bold text-emerald-900">{order.trackingId}</p>
            </div>
          </div>
          <button 
            onClick={() => {
              navigator.clipboard.writeText(order.trackingId!);
              alert('Tracking ID copied!');
            }}
            className="text-[10px] font-bold text-emerald-600 hover:text-emerald-700 transition-colors"
          >
            Copy
          </button>
        </div>
      )}

      {order.status === 'pending' && timeLeft > 0 && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between bg-amber-50 p-3 rounded-xl border border-amber-100">
            <div className="flex items-center gap-2 text-amber-700">
              <Clock size={16} />
              <span className="text-xs font-bold">Modify/Cancel window: {formatTime(timeLeft)}</span>
            </div>
            {!isEditing && (
              <button 
                onClick={() => setIsEditing(true)}
                className="text-xs font-bold text-emerald-600 hover:text-emerald-700 underline"
              >
                Modify Items
              </button>
            )}
          </div>

          <div className="flex gap-3">
            {isEditing ? (
              <>
                <button 
                  onClick={handleSaveModification}
                  disabled={isSaving}
                  className="flex-1 bg-emerald-600 text-white py-3 rounded-xl text-sm font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100 flex items-center justify-center gap-2"
                >
                  {isSaving ? <RefreshCw size={16} className="animate-spin" /> : <Save size={16} />}
                  Save Changes
                </button>
                <button 
                  onClick={() => {
                    setIsEditing(false);
                    setEditedItems(order.items);
                  }}
                  className="px-6 bg-slate-100 text-slate-600 py-3 rounded-xl text-sm font-bold hover:bg-slate-200 transition-all"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button 
                onClick={handleCancel}
                className="flex-1 bg-red-50 text-red-600 py-3 rounded-xl text-sm font-bold hover:bg-red-100 transition-all border border-red-100 flex items-center justify-center gap-2"
              >
                <Trash2 size={16} />
                Cancel Order
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const AdminView = ({ 
  products, 
  categories, 
  orders: initialOrders, 
  setOrders, 
  user,
  userProfile,
  changeRequests,
  paymentMethods,
  isAuthorized,
  setIsAuthorized,
  authorizedRole,
  setAuthorizedRole,
  authorizedId,
  setAuthorizedId,
  setUserProfile,
  ensureAuthorizedSession
}: { 
  products: Product[], 
  categories: string[], 
  orders: Order[], 
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>,
  user: any,
  userProfile: UserProfile | null,
  changeRequests: ChangeRequest[],
  paymentMethods: PaymentMethod[],
  isAuthorized: boolean,
  setIsAuthorized: React.Dispatch<React.SetStateAction<boolean>>,
  authorizedRole: string | null,
  setAuthorizedRole: React.Dispatch<React.SetStateAction<string | null>>,
  authorizedId: string | null,
  setAuthorizedId: React.Dispatch<React.SetStateAction<string | null>>,
  setUserProfile: React.Dispatch<React.SetStateAction<UserProfile | null>>,
  ensureAuthorizedSession: () => Promise<any>
}) => {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'products' | 'orders' | 'categories' | 'pricelist' | 'inventory' | 'approvals' | 'users' | 'parties' | 'payments'>('dashboard');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [editingCategory, setEditingCategory] = useState<{ oldName: string, newName: string } | null>(null);
  const [newCategory, setNewCategory] = useState('');
  const [adminOrderSearch, setAdminOrderSearch] = useState('');
  const [searchResults, setSearchResults] = useState<Order[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isSubmittingApproval, setIsSubmittingApproval] = useState(false);
  
  const [isVerifyingLogin, setIsVerifyingLogin] = useState(false);
  const [loginId, setLoginId] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [productFilter, setProductFilter] = useState<'all' | 'out_of_stock'>('all');
  
  // POS States
  const [isPOSOpen, setIsPOSOpen] = useState(false);
  const handleOpenPOS = () => {
    // Generate Invoice Number
    const year = new Date().getFullYear();
    const count = (initialOrders || []).filter(o => o.invoiceNumber?.startsWith(`INV-${year}`)).length;
    let nextNum = count + 1;
    let finalInv = `INV-${year}${nextNum.toString().padStart(4, '0')}`;
    let safety = 0;
    while ((initialOrders || []).some(o => o.invoiceNumber === finalInv) && safety < 100) {
      nextNum++;
      finalInv = `INV-${year}${nextNum.toString().padStart(4, '0')}`;
      safety++;
    }
    setPosInvoiceNumber(finalInv);
    setPosCart([]);
    setPosSavedOrder(null);
    setPosRemarks('');
    setPosDiscount(0);
    setPosItemSearch('');
    setPosMobileTab('products');
    setIsPOSOpen(true);
  };
  const [posCart, setPosCart] = useState<CartItem[]>([]);
  const [posPaymentMethodId, setPosPaymentMethodId] = useState<string>('');
  const [posCustomerName, setPosCustomerName] = useState('Walk-in Customer');
  const [posCustomerPhone, setPosCustomerPhone] = useState('0000');
  const [posCustomerAddress, setPosCustomerAddress] = useState('In-Store Pickup');
  const [posDiscount, setPosDiscount] = useState<number>(0);
  const [posSearch, setPosSearch] = useState('');
  const [posDate, setPosDate] = useState(() => new Date().toLocaleDateString('en-CA'));
  const [posItemSearch, setPosItemSearch] = useState('');
  const [selectedProductForPOS, setSelectedProductForPOS] = useState<Product | null>(null);
  const [posInvoiceNumber, setPosInvoiceNumber] = useState('');
  const [posRemarks, setPosRemarks] = useState('');
  const [isProcessingSale, setIsProcessingSale] = useState(false);
  const [posSavedOrder, setPosSavedOrder] = useState<Order | null>(null);
  const [posMobileTab, setPosMobileTab] = useState<'products' | 'cart' | 'checkout'>('products');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Party & Ledger States
  const [parties, setParties] = useState<Party[]>([]);
  const [posPaymentMode, setPosPaymentMode] = useState<'paid' | 'credit'>('paid');
  const [posSelectedPartyId, setPosSelectedPartyId] = useState<string>('');
  const [isManagingParty, setIsManagingParty] = useState<Party | null>(null);
  const [newParty, setNewParty] = useState({ name: '', address: '', phone: '' });
  const [selectedLedgerParty, setSelectedLedgerParty] = useState<Party | null>(null);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
  const [reportStartDate, setReportStartDate] = useState(new Date().toLocaleDateString('en-CA'));
  const [reportEndDate, setReportEndDate] = useState(new Date().toLocaleDateString('en-CA'));
  const [reportPartyId, setReportPartyId] = useState<string>('all');
  const [reportPaymentMode, setReportPaymentMode] = useState<'all' | 'paid' | 'credit'>('all');

  const handleRecordPayment = async (partyId: string, amount: number) => {
    const party = parties.find(p => p.id === partyId);
    if (!party) return;
    const newBalance = (party.balance || 0) - amount;
    
    try {
      // Ensure session sync before write
      if (auth.currentUser && isAuthorized && authorizedId && authorizedRole) {
        await setDoc(doc(db, 'users', auth.currentUser.uid), {
          uid: auth.currentUser.uid,
          role: authorizedRole,
          lastActive: Date.now()
        }, { merge: true });
        await new Promise(resolve => setTimeout(resolve, 300));
      }

      const partyRef = doc(db, 'parties', partyId);
      await updateDoc(partyRef, { balance: newBalance });
      
      await addDoc(collection(db, 'ledger'), {
        partyId,
        date: Date.now(),
        description: 'Payment Received',
        amount: -amount,
        balanceAfter: newBalance,
        type: 'payment'
      });
      alert('Payment recorded successfully');
    } catch (e) {
      console.error(e);
      alert(`FAILED TO RECORD PAYMENT:\n${handleFirestoreError(e, 'update', `parties/${partyId}`)}`);
    }
  };

  useEffect(() => {
    if (!isAuthorized) return;
    const unsub = onSnapshot(collection(db, 'parties'), (snapshot) => {
      setParties(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Party)));
    });
    return () => {
      unsub();
    };
  }, [isAuthorized, user?.uid]);

  useEffect(() => {
    if (selectedLedgerParty) {
      const q = query(collection(db, 'ledger'), where('partyId', '==', selectedLedgerParty.id), orderBy('date', 'desc'));
      const unsub = onSnapshot(q, (snapshot) => {
        setLedgerEntries(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as LedgerEntry)));
      });
      return () => unsub();
    }
  }, [selectedLedgerParty]);

  // Inventory Update States
  const [isUpdatingInventory, setIsUpdatingInventory] = useState(false);
  const [inventoryLogs, setInventoryLogs] = useState<{ type: 'success' | 'warn' | 'error', msg: string }[]>([]);
  
  const [newProduct, setNewProduct] = useState<Partial<Product>>({
    name: '',
    category: categories[0] || 'Accessories',
    price: 0,
    description: '',
    imageUrl: '',
    stock: 0,
    deliveryCharges: 0
  });

  const isSuperAdmin = authorizedRole === 'super_admin' || (user?.email === 'ibne285@gmail.com') || authorizedId === 'admin' || userProfile?.role === 'super_admin';
  const isAdmin = isSuperAdmin || authorizedRole === 'admin' || userProfile?.role === 'admin';
  
  const getPaymentLogo = (type: string) => {
    switch (type) {
      case 'EasyPaisa': return 'https://seeklogo.com/images/E/easypaisa-logo-7B27C30DE1-seeklogo.com.png';
      case 'JazzCash': return 'https://seeklogo.com/images/J/jazz-cash-logo-8260D33E94-seeklogo.com.png';
      case 'AskariBank': return 'https://www.askaribank.com/wp-content/themes/askaribank/assets/images/logo.png';
      case 'Bank': return 'https://cdn-icons-png.flaticon.com/512/2830/2830284.png';
      default: return 'https://cdn-icons-png.flaticon.com/512/10149/10149495.png';
    }
  };
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [adminAccounts, setAdminAccounts] = useState<{ id: string, username: string, password: string, role: string }[]>([]);
  const [masterCredentials, setMasterCredentials] = useState({ user: 'admin', pass: 'Kashf123' });
  
  useEffect(() => {
    if (isSuperAdmin) {
      const unsub = onSnapshot(collection(db, '_settings'), (snap) => {
        const master = snap.docs.find(d => d.data().type === 'master_credentials');
        if (master) setMasterCredentials(master.data() as any);
      });
      return () => unsub();
    }
  }, [isSuperAdmin]);
  
  const duplicateProducts = useMemo(() => {
    const counts: Record<string, number> = {};
    products.forEach(p => {
      const name = p.name.trim().toLowerCase();
      counts[name] = (counts[name] || 0) + 1;
    });
    return counts;
  }, [products]);

  const cartSubtotal = posCart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const cartTotal = cartSubtotal; 
  
  useEffect(() => {
    if (isSuperAdmin) {
      const unsub = onSnapshot(collection(db, 'users'), (snap) => {
        setAllUsers(snap.docs.map(doc => ({ ...doc.data() } as UserProfile)));
      });
      
      const unsubAccounts = onSnapshot(collection(db, 'admin_accounts'), (snap) => {
        setAdminAccounts(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as any)));
      });

      return () => {
        unsub();
        unsubAccounts();
      };
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    // Auto-sync anonymous session to users collection if authorized locally
    // This is critical for Firestore rules to recognize the custom admin login
    if (user && isAuthorized && authorizedId && authorizedRole) {
      const syncSession = async () => {
        try {
          const userRef = doc(db, 'users', user.uid);
          await setDoc(userRef, {
            uid: user.uid,
            email: `${authorizedId}@admin.portal`,
            role: authorizedRole,
            lastActive: Date.now()
          }, { merge: true });
        } catch (e) {
          console.error("Session sync failed:", e);
        }
      };
      // Increased frequency or immediate sync on state change
      syncSession();
    }
  }, [user, isAuthorized, authorizedId, authorizedRole]);

  const handleUpdateUserRole = async (uid: string, newRole: string) => {
    if (!isSuperAdmin) return;
    try {
      await updateDoc(doc(db, 'users', uid), { role: newRole });
      alert('User role updated successfully!');
    } catch (err) {
      console.error(err);
      alert('Failed to update role');
    }
  };

  const handleCredentialLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsVerifyingLogin(true);
    try {
      let role = '';
      let id = '';

      // Ensure we are pseudo-authed for firestore rules if needed
      try {
        if (!auth.currentUser) {
          const { signInAnonymously } = await import('firebase/auth');
          await signInAnonymously(auth);
        }
      } catch (authErr) {
        console.warn("Auth warning:", authErr);
        // If anonymous auth is disabled, let the user know if they get permission errors later
      }

      // Check Master Setup first
      let masterDoc;
      try {
        masterDoc = await getDocs(query(collection(db, '_settings'), where('type', '==', 'master_credentials')));
      } catch (permErr) {
        console.error("Bootstrap query failed:", permErr);
        throw new Error("Unable to reach administrative portal. Please check your internet connection and ensure Firebase is correctly configured.");
      }
      let masterData = { user: 'admin', pass: 'Kashf123' };
      if (!masterDoc.empty) {
        masterData = masterDoc.docs[0].data() as any;
      }

      if (loginId.toLowerCase() === masterData.user.toLowerCase() && loginPass === masterData.pass) {
        role = 'super_admin';
        id = masterData.user;
      } else {
        // Check dynamic admin accounts
        const q = query(collection(db, 'admin_accounts'), where('username', '==', loginId), where('password', '==', loginPass));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const acc = snap.docs[0].data();
          role = acc.role;
          id = acc.username;
        } else {
          alert('Invalid ID or Password');
          return;
        }
      }

      setIsAuthorized(true);
      setAuthorizedId(id);
      setAuthorizedRole(role);
      
      localStorage.setItem('admin_id_authorized', 'true');
      localStorage.setItem('admin_id', id);
      localStorage.setItem('admin_role', role);

      // CRITICAL: Sync with Firestore 'users' collection so security rules recognize the session
      let syncCompleted = false;
      try {
        const currentUser = auth.currentUser;
        if (currentUser) {
          await setDoc(doc(db, 'users', currentUser.uid), {
            uid: currentUser.uid,
            email: id.includes('@') ? id : `${id}@admin.portal`,
            role: role,
            lastActive: Date.now()
          }, { merge: true });
          
          // Re-fetch profile to ensure UI state is perfectly in sync
          const profileSnap = await getDoc(doc(db, 'users', currentUser.uid));
          if (profileSnap.exists()) {
            setUserProfile({ uid: currentUser.uid, ...profileSnap.data() } as UserProfile);
          }
          syncCompleted = true;
        }
      } catch (e) {
        console.warn("Session sync warning:", e);
      }
      
      if (!syncCompleted) {
        console.error("Critical: Admin permissions could not be synced to the database.");
      }

      alert(`Login Successful! Session activated for ${id}.`);
    } catch (err) {
      console.error("Master Login Error Details:", err);
      const errorMsg = err instanceof Error ? err.stack || err.message : String(err);
      alert(`LOGIN ERROR v3:\n${errorMsg}\n\nPlease check your internet and try again.`);
    } finally {
      setIsVerifyingLogin(false);
    }
  };

  const handleChangePassword = async (accId: string, currentUsername: string) => {
    if (!isSuperAdmin) return;
    const newPass = prompt(`Enter new password for "${currentUsername}":`);
    if (!newPass) return;
    
    try {
      await updateDoc(doc(db, 'admin_accounts', accId), { password: newPass });
      alert('Password updated successfully!');
    } catch (err) {
      console.error(err);
      alert('Failed to update password');
    }
  };

  const handleUpdateAdminRole = async (accId: string, currentUsername: string, currentRole: string) => {
    if (!isSuperAdmin) return;
    const newRole = currentRole === 'admin' ? 'super_admin' : 'admin';
    if (!window.confirm(`Change ${currentUsername} role to ${newRole.replace('_', ' ')}?`)) return;

    try {
      await updateDoc(doc(db, 'admin_accounts', accId), { role: newRole });
      alert('Role updated successfully!');
    } catch (err) {
      console.error(err);
      alert('Failed to update role');
    }
  };

  // Helper: Request a change instead of direct mutation if not super admin
  const requestChange = async (type: 'add' | 'edit' | 'delete', targetId: string | undefined, data: any) => {
    if (isSuperAdmin) return true; // Let the caller decide to skip and do direct mutation or I handle it here

    setIsSubmittingApproval(true);
    try {
      await addDoc(collection(db, 'change_requests'), {
        type,
        targetId: targetId || null,
        data,
        requesterUid: user.uid,
        requesterEmail: user.email,
        status: 'pending',
        timestamp: Date.now()
      });
      alert('Change request submitted for Super Admin approval!');
      return false; // Did not mutate directly
    } catch (err) {
      console.error(err);
      alert('Failed to submit change request');
      return false;
    } finally {
      setIsSubmittingApproval(false);
    }
  };

  // --- PDF Inventory Parsing ---
  const parseInventoryPDF = async (file: File, targetCategory?: string) => {
    setIsUpdatingInventory(true);
    setInventoryLogs([{ type: 'success', msg: `Starting ${targetCategory || 'General'} Inventory Update...` }]);
    
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument(arrayBuffer).promise;
      let allLines: string[] = [];
      
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        
        // Group items by Y coordinate to reconstruct lines accurately
        const items = textContent.items as any[];
        const lineGroups: { [y: number]: any[] } = {};
        
        items.forEach(item => {
          const y = item.transform[5]; // Y coordinate
          // Use a small buffer to handle slight alignment offsets
          const foundY = Object.keys(lineGroups).find(key => Math.abs(Number(key) - y) < 5);
          const targetY = foundY ? Number(foundY) : y;

          if (!lineGroups[targetY]) lineGroups[targetY] = [];
          lineGroups[targetY].push(item);
        });

        // Sort Y coordinates descending (top to bottom)
        const sortedY = Object.keys(lineGroups).map(Number).sort((a, b) => b - a);
        
        sortedY.forEach(yVal => {
          // Sort items within line by X coordinate
          const lineItems = lineGroups[yVal].sort((a, b) => a.transform[4] - b.transform[4]);
          const lineText = lineItems.map(item => item.str).join(" ").trim();
          if (lineText) allLines.push(lineText);
        });
      }

      setInventoryLogs(prev => [...prev, { type: 'success', msg: `Extracted ${allLines.length} lines from PDF.` }]);

      const updates: { name: string, stock: number, price?: number }[] = [];
      
      allLines.forEach(line => {
        // Handle lines like: "MEHFIL MH-1212 8 367,200"
        // Also: "ROKO HOT RED 4 8,600"
        // Regex: (.+?) (Stock) (Value/Price)
        const parts = line.split(/\s+/).filter(p => p.length > 0);
        if (parts.length >= 2) {
          // If last part is a number (possibly with commas), it's likely stock or value
          // Usually it's: [Name parts...] [Stock] [Value]
          const last = parts[parts.length - 1].replace(/,/g, '');
          const secondLast = parts[parts.length - 2].replace(/,/g, '');
          
          let stock = 0;
          let name = "";
          
          if (!isNaN(parseFloat(last)) && !isNaN(parseFloat(secondLast))) {
            // Case where both last and second last are numbers: [Name] [Stock] [Value]
            stock = parseInt(secondLast);
            name = parts.slice(0, parts.length - 2).join(" ").trim();
          } else if (!isNaN(parseFloat(last))) {
            // Case where only last is a number: [Name] [Stock]
            stock = parseInt(last);
            name = parts.slice(0, parts.length - 1).join(" ").trim();
          }

          if (name.length > 2 && !isNaN(stock) && 
              !['Item Name', 'Sub Total', 'Grand Total', 'Stock Summary', 'Gulshan Traders', 'Stock summary'].some(term => name.toLowerCase().includes(term.toLowerCase()))) {
            updates.push({ name, stock });
          }
        }
      });

      if (updates.length === 0) {
        setInventoryLogs(prev => [...prev, { type: 'error', msg: "No items detected. If PDF is scanned (images), text cannot be read." }]);
        // Fallback: log raw text to debug
        console.log("Raw Lines:", allLines);
      }

      let updatedCount = 0;
      let addedCount = 0;

      // Map to identify and handle internal duplicates before saving
      const consolidatedUpdates: { [name: string]: number } = {};
      updates.forEach(u => {
        consolidatedUpdates[u.name.toLowerCase().trim()] = u.stock;
      });

      for (const nameKey in consolidatedUpdates) {
        const stockValue = consolidatedUpdates[nameKey];
        // Find ALL matching products to handle duplicates in DB
        const existingEntries = products.filter(p => p.name.toLowerCase().trim() === nameKey);
        
        if (existingEntries.length > 0) {
          // Update the first one
          const master = existingEntries[0];
          await updateDoc(doc(db, 'products', master.id), { stock: stockValue });
          
          // If there were multiples in DB, they are now "stale" or should be merged
          // The user asked to merge duplicates, so we'll delete the others
          if (existingEntries.length > 1) {
            for (let i = 1; i < existingEntries.length; i++) {
              await deleteDoc(doc(db, 'products', existingEntries[i].id));
            }
            setInventoryLogs(prev => [...prev, { type: 'warn', msg: `Merged & Updated: ${master.name}` }]);
          } else {
            setInventoryLogs(prev => [...prev, { type: 'success', msg: `Updated: ${master.name} (Stock: ${stockValue})` }]);
          }
          updatedCount++;
        } else {
          // Find original name from updates list for correct casing
          const originalName = updates.find(u => u.name.toLowerCase().trim() === nameKey)?.name || nameKey;
          await addDoc(collection(db, 'products'), {
            name: originalName,
            price: 0,
            stock: stockValue,
            category: targetCategory || 'Accessories',
            description: 'Added via PDF inventory sync',
            imageUrl: 'https://picsum.photos/seed/' + encodeURIComponent(originalName) + '/400/400',
            deliveryCharges: 0,
            isDeliveryAvailable: true
          });
          setInventoryLogs(prev => [...prev, { type: 'warn', msg: `Added New: ${originalName} (Stock: ${stockValue})` }]);
          addedCount++;
        }
      }

      setInventoryLogs(prev => [...prev, { type: 'success', msg: `Inventory Sync Complete! Updated/Merged: ${updatedCount}, Added: ${addedCount}` }]);
    } catch (err) {
      console.error("PDF Parsing error:", err);
      setInventoryLogs(prev => [...prev, { type: 'error', msg: "Error parsing PDF. Check browser console for details." }]);
    } finally {
      setIsUpdatingInventory(false);
    }
  };

  const handleAdminOrderSearch = async () => {
    if (!adminOrderSearch) {
      setSearchResults(null);
      return;
    }
    setIsSearching(true);
    const q = adminOrderSearch.trim().toUpperCase();
    
    try {
      const ordersRef = collection(db, 'orders');
      let found: Order[] = [];

      // Search by exact ID or short ID (last 6)
      const qId = query(ordersRef, where('__name__', '>=', q), where('__name__', '<=', q + '\uf8ff'));
      const idSnap = await getDocs(qId);
      idSnap.forEach(doc => found.push({ id: doc.id, ...doc.data() } as Order));

      // NEW: Search by Invoice Number (e.g. TAYOOR-12345)
      const qInv = query(ordersRef, where('invoiceNumber', '==', q));
      const invSnap = await getDocs(qInv);
      invSnap.forEach(doc => {
        if (!found.find(f => f.id === doc.id)) {
          found.push({ id: doc.id, ...doc.data() } as Order);
        }
      });

      // Also search by phone if it looks like a number
      if (/^\d+$/.test(q)) {
        const qPhone = query(ordersRef, where('customerPhone', '==', q));
        const phoneSnap = await getDocs(qPhone);
        phoneSnap.forEach(doc => {
          if (!found.find(f => f.id === doc.id)) {
            found.push({ id: doc.id, ...doc.data() } as Order);
          }
        });
      }

      setSearchResults(found);
    } catch (err) {
      console.error("Admin search error:", err);
    } finally {
      setIsSearching(false);
    }
  };

  const currentOrders = searchResults || initialOrders;

  const handleGoogleLogin = async () => {
    try {
      await loginWithGoogle();
      alert('Logging in...');
    } catch (err) {
      console.error(err);
      alert('Google login failed.');
    }
  };

  const handleLogout = () => {
    setIsAuthorized(false);
    setAuthorizedId(null);
    setAuthorizedRole(null);
    setLoginId('');
    setLoginPass('');
    localStorage.clear();
    signOut(auth);
    setActiveTab('home');
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategory) return;
    try {
      await ensureAuthorizedSession();
      await addDoc(collection(db, 'categories'), { name: newCategory });
      setNewCategory('');
      alert('Category added!');
    } catch (err) {
      alert(`FAILED TO ADD CATEGORY:\n${handleFirestoreError(err, 'create', 'categories')}`);
    }
  };

  const handleDeleteCategory = async (name: string) => {
    if (!window.confirm(`Are you sure you want to delete category "${name}"?`)) return;
    try {
      await ensureAuthorizedSession();
      const q = query(collection(db, 'categories'), where('name', '==', name));
      const snapshot = await getDocs(q);
      for (const d of snapshot.docs) {
        await deleteDoc(doc(db, 'categories', d.id));
      }
      alert('Category deleted!');
    } catch (err) {
      alert(`FAILED TO DELETE CATEGORY:\n${handleFirestoreError(err, 'delete', 'categories')}`);
    }
  };

  const handleUpdateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory || !editingCategory.newName || editingCategory.newName === editingCategory.oldName) {
      setEditingCategory(null);
      return;
    }

    try {
      await ensureAuthorizedSession();
      // 1. Update category document
      const q = query(collection(db, 'categories'), where('name', '==', editingCategory.oldName));
      const snapshot = await getDocs(q);
      
      for (const d of snapshot.docs) {
        await updateDoc(doc(db, 'categories', d.id), { name: editingCategory.newName });
      }

      // 2. Update all products with this category
      const pq = query(collection(db, 'products'), where('category', '==', editingCategory.oldName));
      const pSnapshot = await getDocs(pq);
      
      for (const pd of pSnapshot.docs) {
        await updateDoc(doc(db, 'products', pd.id), { category: editingCategory.newName });
      }

      setEditingCategory(null);
      alert('Category updated successfully!');
    } catch (err) {
      console.error(err);
      alert(`FAILED TO UPDATE CATEGORY:\n${handleFirestoreError(err, 'update', 'categories')}`);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProduct.name || !newProduct.price || !newProduct.imageUrl) {
      alert('Please fill in all required fields (Name, Price, Image URL)');
      return;
    }

    // Check for duplicates
    const isDuplicate = products.some(p => p.name.toLowerCase().trim() === (newProduct.name || '').toLowerCase().trim());
    if (isDuplicate) {
      alert(`Error: A product with the name "${newProduct.name}" already exists. Please use a unique name or update the existing one.`);
      return;
    }

    const productData = {
      ...newProduct,
      category: newProduct.category || categories[0] || 'Accessories',
      isDeliveryAvailable: true
    };

    if (!isAdmin) {
      await requestChange('add', undefined, productData);
      return;
    }

    try {
      await ensureAuthorizedSession();
      await addDoc(collection(db, 'products'), productData);
      setNewProduct({ name: '', category: categories[0] || 'Accessories', price: 0, description: '', imageUrl: '', stock: 0 });
      setIsAddingProduct(false);
      alert('Product added successfully!');
    } catch (err) {
      console.error('Add error:', err);
      alert(`FAILED TO ADD PRODUCT:\n${handleFirestoreError(err, 'create', 'products')}`);
    }
  };

  const handleUpdateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    // Check for duplicates if name changed
    const originalProduct = products.find(p => p.id === editingProduct.id);
    if (originalProduct && originalProduct.name.toLowerCase().trim() !== editingProduct.name.toLowerCase().trim()) {
      const isDuplicate = products.some(p => p.id !== editingProduct.id && p.name.toLowerCase().trim() === editingProduct.name.toLowerCase().trim());
      if (isDuplicate) {
        alert(`Error: Cannot rename to "${editingProduct.name}" as another product already has this name.`);
        return;
      }
    }

    const { id, ...data } = editingProduct;
    const cleanedData = cleanFirestoreData(data);

    try {
      await ensureAuthorizedSession();
      await updateDoc(doc(db, 'products', id), cleanedData);
      setEditingProduct(null);
      setIsAddingProduct(false);
      alert('Product updated successfully!');
    } catch (err) {
      console.error('Update error:', err);
      alert(`FAILED TO UPDATE PRODUCT:\n${handleFirestoreError(err, 'update', `products/${id}`)}`);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this product?')) return;
    
    // Check local admin state
    if (!isAdmin) {
      alert('Unauthorized: Only administrators can delete products.');
      return;
    }

    try {
      await ensureAuthorizedSession();
      await deleteDoc(doc(db, 'products', id));
      alert('Product deleted successfully!');
    } catch (err) {
      console.error('Delete error:', err);
      alert(`FAILED TO DELETE PRODUCT:\n${handleFirestoreError(err, 'delete', `products/${id}`)}`);
    }
  };

  const handleApproveRequest = async (req: ChangeRequest) => {
    if (!isSuperAdmin) return;
    try {
      if (req.type === 'add') {
        const cleanedAdd = cleanFirestoreData(req.data);
        await addDoc(collection(db, 'products'), cleanedAdd);
      } else if (req.type === 'edit') {
        if (req.targetId) {
          const cleanedEdit = cleanFirestoreData(req.data);
          await updateDoc(doc(db, 'products', req.targetId), cleanedEdit);
        }
      } else if (req.type === 'delete') {
        if (req.targetId) {
          await deleteDoc(doc(db, 'products', req.targetId));
        }
      }
      await updateDoc(doc(db, 'change_requests', req.id), { status: 'approved' });
      alert('Request approved and applied!');
    } catch (err) {
      console.error(err);
      alert('Approval failed.');
    }
  };

  const handleRejectRequest = async (reqId: string) => {
    if (!isSuperAdmin) return;
    try {
      await updateDoc(doc(db, 'change_requests', reqId), { status: 'rejected' });
      alert('Request rejected.');
    } catch (err) {
      alert('Rejection failed.');
    }
  };

  const handleMergeDuplicates = async () => {
    if (!window.confirm('This will find products with the same name and merge their stock into a single entry. This action cannot be undone. Continue?')) {
      return;
    }

    const nameMap: { [name: string]: Product[] } = {};
    products.forEach(p => {
      const name = p.name.toLowerCase().trim();
      if (!nameMap[name]) nameMap[name] = [];
      nameMap[name].push(p);
    });

    let mergedCount = 0;
    try {
      for (const name in nameMap) {
        const group = nameMap[name];
        if (group.length > 1) {
          // Keep the first one, merge others into it
          const master = group[0];
          const others = group.slice(1);
          
          let totalStock = (master.stock || 0);
          for (const other of others) {
            totalStock += (other.stock || 0);
            // Delete the duplicate
            await deleteDoc(doc(db, 'products', other.id));
          }
          
          // Update master stock
          await updateDoc(doc(db, 'products', master.id), { stock: totalStock });
          mergedCount += others.length;
        }
      }
      alert(`Merge complete! Reduced ${mergedCount} duplicate entries.`);
    } catch (err) {
      console.error("Merge error:", err);
      alert("Failed to complete merge process.");
    }
  };

  const handleUpdateOrderStatus = async (id: string, status: string) => {
    try {
      await ensureAuthorizedSession();
      await updateDoc(doc(db, 'orders', id), { status });
      alert('Order status updated!');
    } catch (err) {
      alert(`FAILED TO UPDATE STATUS:\n${handleFirestoreError(err, 'update', 'orders')}`);
    }
  };

  const handleUpdateOrder = async (id: string, updates: Partial<Order>) => {
    try {
      await ensureAuthorizedSession();
      await updateDoc(doc(db, 'orders', id), updates);
      alert('Order updated successfully!');
    } catch (err) {
      console.error("Update order error:", err);
      alert(`FAILED TO UPDATE ORDER:\n${handleFirestoreError(err, 'update', 'orders')}`);
    }
  };

  const handleDeleteOrder = async (id: string) => {
    if (!id) return;
    if (!window.confirm('Are you sure you want to delete this order? This action cannot be undone.')) return;
    
    try {
      await ensureAuthorizedSession();
      await deleteDoc(doc(db, 'orders', id));
      
      // Force UI update for search results and initial list
      if (searchResults) {
        setSearchResults(prev => prev ? prev.filter(o => o.id !== id) : null);
      }
      setOrders(prev => prev.filter(o => o.id !== id));
      
      alert('Order deleted successfully!');
    } catch (err) {
      console.error("Delete order error:", err);
      alert(`FAILED TO DELETE ORDER:\n${handleFirestoreError(err, 'delete', 'orders')}`);
    }
  };

  const handleUpdateTrackingId = async (id: string, trackingId: string) => {
    try {
      await ensureAuthorizedSession();
      await updateDoc(doc(db, 'orders', id), { trackingId });
      alert('Tracking ID updated!');
    } catch (err) {
      alert(`FAILED TO UPDATE TRACKING ID:\n${handleFirestoreError(err, 'update', 'orders')}`);
    }
  };

  const handleClearAllOrders = async () => {
    if (!window.confirm('CRITICAL ACTION: Are you sure you want to delete ALL orders? This will wipe the entire history forever.')) return;
    if (!window.confirm('ARE YOU ABSOLUTELY SURE? This cannot be reversed.')) return;
    
    try {
      await ensureAuthorizedSession();
      const q = query(collection(db, 'orders'));
      const snap = await getDocs(q);
      const batch = writeBatch(db);
      
      snap.docs.forEach(d => {
        batch.delete(d.ref);
      });
      
      await batch.commit();
      setOrders([]);
      if (searchResults) setSearchResults([]);
      alert('All orders have been cleared successfully.');
    } catch (err) {
      alert(`FAILED TO CLEAR ORDERS:\n${handleFirestoreError(err, 'delete', 'orders')}`);
    }
  };

  if (!isAuthorized) {
    return (
      <div className="max-w-md mx-auto py-20 px-4">
        <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-xl space-y-8">
          <div className="text-center space-y-2">
            <div className="bg-emerald-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto text-emerald-600 mb-4 transition-transform hover:scale-110">
              <Bird size={32} />
            </div>
            <h2 className="text-2xl font-black text-slate-800 tracking-tight">Tayoor Al-Jannah Traders</h2>
            <p className="text-slate-500 text-xs font-medium uppercase tracking-widest">Sign in to your administration account</p>
          </div>

          <form onSubmit={handleCredentialLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Login ID</label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-500 transition-colors">
                  <Hash size={18} />
                </div>
                <input 
                  type="text"
                  required
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder="Enter Username"
                  className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-slate-700"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Password</label>
              <div className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-500 transition-colors">
                  <ShieldCheck size={18} />
                </div>
                <input 
                  type={showLoginPassword ? "text" : "password"}
                  required
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-12 pr-12 py-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-slate-700"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword(!showLoginPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-emerald-500 transition-colors p-1"
                >
                  {showLoginPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button 
              type="submit"
              disabled={isVerifyingLogin}
              className="w-full bg-slate-900 text-white py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-emerald-600 transition-all shadow-xl shadow-slate-200 flex items-center justify-center gap-3 disabled:opacity-50 group"
            >
              {isVerifyingLogin ? <RefreshCw size={20} className="animate-spin" /> : (
                <>
                  Access Dashboard
                  <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>

            <div className="relative py-4">
               <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-100"></div>
               </div>
               <div className="relative flex justify-center text-[10px] uppercase font-bold tracking-widest">
                  <span className="bg-white px-4 text-slate-300">Alternatively</span>
               </div>
            </div>

            <button 
              type="button"
              onClick={async () => {
                try {
                  const { user: gUser } = await loginWithGoogle();
                  if (gUser.email === 'ibne285@gmail.com') {
                    setIsAuthorized(true);
                    setAuthorizedId('admin');
                    setAuthorizedRole('super_admin');
                    localStorage.setItem('admin_id_authorized', 'true');
                    localStorage.setItem('admin_role', 'super_admin');
                    localStorage.setItem('admin_id', 'admin');
                    alert('Authenticated as Admin via Google');
                  } else {
                    alert('This Google account is not authorized as an admin.');
                  }
                } catch (e) {
                  alert('Google Login Failed');
                }
              }}
              className="w-full bg-white border border-slate-200 text-slate-600 py-4 rounded-2xl font-bold hover:bg-slate-50 transition-all flex items-center justify-center gap-3"
            >
              <img src="https://www.google.com/favicon.ico" className="w-4 h-4" alt="G" />
              Admin Login with Google
            </button>
          </form>
          
          <p className="text-[10px] text-center text-slate-400 italic">Protected with SSL encryption. Restricted access only.</p>
          <button 
            onClick={() => {
              localStorage.clear();
              window.location.reload();
            }}
            className="w-full text-[10px] text-slate-300 hover:text-slate-500 transition-colors uppercase font-bold tracking-widest"
          >
            Clear Browser Cache & Reset
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <h2 className="text-3xl font-bold text-slate-800">Admin Dashboard</h2>
              <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-100 mt-1">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                <span className="text-[10px] font-black uppercase tracking-widest">{authorizedId}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${isSuperAdmin ? 'bg-purple-100 text-purple-600' : 'bg-blue-100 text-blue-600'}`}>
                {authorizedRole?.replace('_', ' ')}
              </span>
              <span className="text-[10px] font-medium text-slate-400">Session ID: {authorizedId}</span>
            </div>
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            <button 
              onClick={handleOpenPOS}
              className="flex items-center gap-2 px-6 py-3 bg-emerald-600 text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 active:scale-95 group"
            >
              <ShoppingCart size={18} className="group-hover:rotate-12 transition-transform" />
              New Sale (POS)
            </button>

            <div className="flex bg-slate-100 p-1.5 rounded-2xl overflow-x-auto shadow-inner border border-slate-200">
               {[
                 { id: 'dashboard', icon: BarChart3, label: 'Dashboard' },
                 { id: 'products', icon: ShoppingBag, label: 'Products' },
                 { id: 'orders', icon: FileText, label: 'Orders' },
                 { id: 'parties', icon: Phone, label: 'Parties' },
                 { id: 'reports', icon: BarChart3, label: 'Reports' }
               ].map((tab) => (
                 <button 
                   key={tab.id}
                   onClick={() => setActiveTab(tab.id as any)}
                   className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${activeTab === tab.id ? 'bg-white text-emerald-600 shadow-md transform -translate-y-0.5' : 'text-slate-500 hover:text-slate-700'}`}
                 >
                   <tab.icon size={14} />
                   <span className="hidden sm:inline">{tab.label}</span>
                 </button>
               ))}
            </div>

            <button 
              onClick={() => setIsSettingsOpen(true)}
              className="p-3 bg-white border border-slate-200 text-slate-600 rounded-2xl hover:bg-slate-50 transition-all shadow-sm hover:shadow-md active:scale-95 relative group"
            >
              <Settings size={22} className="group-hover:rotate-90 transition-transform duration-500" />
              {isSuperAdmin && changeRequests.some(r => r.status === 'pending') && (
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-white animate-pulse"></span>
              )}
            </button>

            <button 
              onClick={handleLogout}
              className="p-3 bg-red-50 border border-red-100 text-red-500 rounded-2xl hover:bg-red-100 transition-all active:scale-95 group"
              title="Logout"
            >
              <LogOut size={22} className="group-hover:-translate-x-1 transition-transform" />
            </button>
          </div>
      </div>

      <AnimatePresence>
        {isSettingsOpen && (
          <div className="fixed inset-0 z-[100] flex justify-end">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSettingsOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative w-full max-w-sm bg-white h-full shadow-2xl flex flex-col"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                 <div>
                    <h3 className="text-lg font-black text-slate-800 tracking-tight">Portal Settings</h3>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Admin Control Panel</p>
                 </div>
                 <button 
                   onClick={() => setIsSettingsOpen(false)}
                   className="p-2 hover:bg-white rounded-xl transition-all text-slate-400 hover:text-slate-600 shadow-sm border border-transparent hover:border-slate-200"
                 >
                   <X size={20} />
                 </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                 <div className="space-y-1">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2">Primary Controls</p>
                    <div className="grid grid-cols-1 gap-2">
                       {[
                         { id: 'inventory', icon: Package, label: 'Inventory Sync', desc: 'Sync via PDF', color: 'blue' },
                         { id: 'categories', icon: Layers, label: 'Categories', desc: 'Manage Product Types', color: 'emerald' },
                         { id: 'pricelist', icon: Hash, label: 'Price List', desc: 'Batch Price Management', color: 'orange' },
                         { id: 'payments', icon: CreditCard, label: 'Payment Settings', desc: 'Logos & Accounts', color: 'purple' },
                       ].map((item) => (
                         <button 
                           key={item.id}
                           onClick={() => { setActiveTab(item.id as any); setIsSettingsOpen(false); }}
                           className="flex items-center gap-4 p-4 rounded-2xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-all group"
                         >
                            <div className={`p-3 rounded-xl bg-${item.color}-50 text-${item.color}-600 group-hover:scale-110 transition-transform`}>
                               <item.icon size={20} />
                            </div>
                            <div className="text-left">
                               <p className="font-black text-slate-800 text-sm">{item.label}</p>
                               <p className="text-[10px] font-medium text-slate-400">{item.desc}</p>
                            </div>
                         </button>
                       ))}
                    </div>
                 </div>

                 {isSuperAdmin && (
                   <div className="space-y-1 pt-4">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2">Global Admin Power</p>
                      <div className="grid grid-cols-1 gap-2">
                         {[
                           { id: 'approvals', icon: ShieldCheck, label: 'Task Approvals', desc: 'Review requested changes', color: 'rose', badge: changeRequests.filter(r => r.status === 'pending').length },
                           { id: 'users', icon: Settings, label: 'Admin Management', desc: 'Manage login accounts', color: 'indigo' },
                         ].map((item) => (
                           <button 
                             key={item.id}
                             onClick={() => { setActiveTab(item.id as any); setIsSettingsOpen(false); }}
                             className="flex items-center gap-4 p-4 rounded-2xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-all group relative"
                           >
                              <div className={`p-3 rounded-xl bg-${item.color}-50 text-${item.color}-600 group-hover:scale-110 transition-transform`}>
                                 <item.icon size={20} />
                              </div>
                              <div className="text-left">
                                 <p className="font-black text-slate-800 text-sm">{item.label}</p>
                                 <p className="text-[10px] font-medium text-slate-400">{item.desc}</p>
                              </div>
                              {item.badge && (
                                <span className="absolute top-4 right-4 bg-rose-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-lg">
                                  {item.badge}
                                </span>
                              )}
                           </button>
                         ))}
                      </div>
                   </div>
                 )}

                 <div className="pt-8 px-2">
                    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                       <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2 text-center">Session Security</p>
                       <div className="flex items-center gap-3 justify-center mb-4">
                          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                          <span className="text-[10px] font-bold text-slate-600">Encrypted Admin Access Active</span>
                       </div>
                       <button 
                         onClick={handleLogout}
                         className="w-full py-3 bg-white text-red-500 rounded-xl text-xs font-black uppercase tracking-widest border border-red-100 hover:bg-red-50 transition-all shadow-sm flex items-center justify-center gap-2 mt-4"
                       >
                         <LogOut size={16} /> Close Session
                       </button>
                    </div>
                 </div>
              </div>
              
              <div className="p-6 bg-slate-50/50 border-t border-slate-100">
                 <p className="text-center text-[10px] font-black text-slate-300 uppercase tracking-widest">Tayoor Al-Jannah Admin Portal v4.2</p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {activeTab === 'dashboard' && (
        <div className="space-y-8 animate-in fade-in duration-700">
           {/* Hero Summary */}
           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { label: 'Today Orders', value: (initialOrders || []).filter(o => {
                  const oDate = o.orderDate || new Date(o.timestamp).toLocaleDateString('en-CA');
                  return oDate === new Date().toLocaleDateString('en-CA');
                }).length, icon: ShoppingBag, color: 'emerald' },
                { label: 'Today Sales', value: `Rs ${(initialOrders || []).filter(o => {
                  const oDate = o.orderDate || new Date(o.timestamp).toLocaleDateString('en-CA');
                  return oDate === new Date().toLocaleDateString('en-CA');
                }).reduce((s,o) => s + (o.totalAmount || 0), 0).toLocaleString()}`, icon: BarChart3, color: 'blue' },
                { label: 'Active Credit', value: `Rs ${parties.reduce((s,p) => s + (p.balance || 0), 0).toLocaleString()}`, icon: CreditCard, color: 'orange' },
                { label: 'Out of Stock', value: products.filter(p => !p.stock || p.stock <= 0).length, icon: AlertCircle, color: 'red' }
              ].map((stat, i) => (
                <div 
                  key={i} 
                  onClick={() => {
                    if (stat.label === 'Out of Stock') {
                      setProductFilter('out_of_stock');
                      setActiveTab('products');
                    }
                  }}
                  className={`bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-xl transition-all duration-500 group ${stat.label === 'Out of Stock' ? 'cursor-pointer hover:border-red-200' : ''}`}
                >
                   <div className="flex items-center gap-4">
                      <div className={`p-4 rounded-2xl bg-${stat.color}-50 text-${stat.color}-600 group-hover:scale-110 transition-transform`}>
                         <stat.icon size={24} />
                      </div>
                      <div>
                         <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{stat.label}</p>
                         <h4 className="text-xl font-black text-slate-900 tracking-tight">{stat.value}</h4>
                      </div>
                   </div>
                </div>
              ))}
           </div>

           {/* Quick Actions & Recent */}
           <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-6">
                 <div className="bg-white p-8 rounded-[3rem] border border-slate-100 shadow-sm space-y-6">
                    <div className="flex items-center justify-between">
                       <h3 className="text-xl font-black text-slate-900 flex items-center gap-2">
                          <Clock size={20} className="text-emerald-500" /> Recent Activity
                       </h3>
                       <button onClick={() => setActiveTab('orders')} className="text-xs font-bold text-emerald-600 uppercase tracking-widest hover:underline">View All</button>
                    </div>
                    <div className="space-y-4">
                       {(initialOrders || []).slice().sort((a,b) => (b.timestamp || 0) - (a.timestamp || 0)).slice(0, 8).map(order => (
                         <div key={order.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl group hover:bg-white hover:shadow-lg transition-all border border-transparent hover:border-slate-100">
                            <div className="flex items-center gap-4">
                               <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs ${order.status === 'delivered' ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}>
                                  {order.customerName.charAt(0)}
                               </div>
                               <div>
                                  <p className="text-sm font-bold text-slate-800">{order.customerName}</p>
                                  <p className="text-[10px] text-slate-400 font-bold uppercase">{order.invoiceNumber || order.id.slice(-6)} • {new Date(order.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                               </div>
                            </div>
                            <div className="text-right">
                               <p className="text-sm font-black text-slate-900">Rs {order.totalAmount.toLocaleString()}</p>
                               <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded ${order.status === 'delivered' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>{order.status}</span>
                            </div>
                         </div>
                       ))}
                    </div>
                 </div>
              </div>

              <div className="space-y-6">
                 <div className="bg-slate-900 p-8 rounded-[3rem] text-white space-y-6 shadow-2xl relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full -mr-16 -mt-16 blur-2xl group-hover:scale-150 transition-transform duration-1000"></div>
                    <div className="relative">
                       <h3 className="text-xl font-bold mb-1">Quick POS</h3>
                       <p className="text-slate-400 text-xs mb-6">Create a walk-in sale immediately</p>
                       <button 
                         onClick={() => {
                           handleOpenPOS();
                         }}
                         className="w-full bg-emerald-500 text-white py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-emerald-400 transition-all shadow-xl shadow-emerald-500/20 active:scale-95"
                       >
                          Start New POS
                       </button>
                    </div>
                 </div>

                 <div className="bg-white p-8 rounded-[3rem] border border-slate-100 shadow-sm space-y-6">
                    <h3 className="text-lg font-bold text-slate-800">Admin Functions</h3>
                    <div className="grid grid-cols-2 gap-3">
                       {[
                         { label: 'Add Product', icon: Plus, tab: 'products' },
                         { label: 'Stock Sync', icon: RefreshCw, tab: 'inventory' },
                         { label: 'Parties', icon: Layers, tab: 'parties' },
                         { label: 'Reports', icon: BarChart3, tab: 'reports' }
                       ].map((action, i) => (
                         <button 
                           key={i}
                           onClick={() => setActiveTab(action.tab as any)}
                           className="flex flex-col items-center justify-center p-4 bg-slate-50 rounded-2xl hover:bg-slate-900 hover:text-white transition-all group"
                         >
                            <action.icon size={20} className="mb-2 group-hover:scale-110 transition-transform" />
                            <span className="text-[9px] font-black uppercase tracking-wider text-center">{action.label}</span>
                         </button>
                       ))}
                    </div>
                 </div>
              </div>
           </div>
        </div>
      )}

      {activeTab === 'payments' && (
        <div className="space-y-6">
          <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="bg-blue-50 p-3 rounded-2xl text-blue-600 shadow-sm">
                  <CreditCard size={24} strokeWidth={2.5} />
                </div>
                <div>
                  <h3 className="text-xl font-black text-slate-800">Dynamic Payment Methods</h3>
                  <p className="text-xs text-slate-400 font-medium">Add bank accounts, IBANs, or digital wallets (EasyPaisa/JazzCash).</p>
                </div>
              </div>
              <button 
                onClick={async () => {
                  const type = prompt('Select Type (EasyPaisa / JazzCash / AskariBank / Bank / Other):', 'AskariBank') as any;
                  if (!['EasyPaisa', 'JazzCash', 'AskariBank', 'Bank', 'Other'].includes(type)) return;
                  const name = prompt(`${type} Brand Name (e.g. Allied Bank / Askari / My Wallet):`);
                  const title = prompt('Account Title (Name):');
                  const number = prompt('Account / Phone Number:');
                  const iban = type === 'Bank' ? (prompt('IBAN Number (Optional):') || '') : '';
                  const qr = prompt('QR Code Image URL (Optional):') || '';
                  
                  if (!name || !title || !number) {
                    alert('Name, Title and Number are required.');
                    return;
                  }

                  try {
                    await ensureAuthorizedSession();
                    await addDoc(collection(db, 'paymentMethods'), {
                      type,
                      name,
                      title,
                      accountNumber: number,
                      iban,
                      qrCodeUrl: qr,
                      createdAt: Date.now()
                    });
                    alert('Payment method added!');
                  } catch (e) {
                    console.error("Save payment method error:", e);
                    alert(`FAILED TO SAVE PAYMENT METHOD:\n${handleFirestoreError(e, 'create', 'paymentMethods')}`);
                  }
                }}
                className="flex items-center gap-3 px-6 py-3 bg-blue-600 text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-blue-500 transition-all shadow-xl shadow-blue-100 active:scale-95"
              >
                <Plus size={16} /> Add New Method
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {paymentMethods.map(m => (
                <div key={m.id} className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100 relative group hover:bg-white hover:border-blue-100 transition-all hover:shadow-xl hover:shadow-slate-100">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-2">
                       {m.type === 'EasyPaisa' && <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center text-[8px] font-black text-white shadow-sm ring-1 ring-emerald-200">EP</div>}
                       {m.type === 'JazzCash' && <div className="w-6 h-6 rounded-full bg-red-600 flex items-center justify-center text-[8px] font-black text-white shadow-sm ring-1 ring-red-200">JC</div>}
                       {m.type === 'AskariBank' && <div className="w-6 h-6 rounded-full bg-slate-900 flex items-center justify-center text-[8px] font-black text-white shadow-sm ring-1 ring-slate-700">AK</div>}
                       
                       <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${
                         m.type === 'Bank' ? 'bg-indigo-100 text-indigo-600' : 
                         m.type === 'EasyPaisa' ? 'bg-emerald-100 text-emerald-600 shadow-sm shadow-emerald-100' : 
                         m.type === 'JazzCash' ? 'bg-red-100 text-red-600 shadow-sm shadow-red-100' : 
                         m.type === 'AskariBank' ? 'bg-blue-900 text-white shadow-lg shadow-blue-200' :
                         'bg-slate-200 text-slate-600'
                       }`}>
                         {m.type === 'AskariBank' ? 'Askari Bank' : (m.type === 'Other' ? m.name : m.type)}
                       </span>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                       <button 
                        onClick={async () => {
                          if (confirm('Delete this payment method?')) {
                            await deleteDoc(doc(db, 'paymentMethods', m.id));
                          }
                        }}
                        className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                       >
                         <Trash2 size={16} />
                       </button>
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                    <div>
                      <h4 className="text-sm font-black text-slate-800">{m.name}</h4>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{m.title}</p>
                    </div>

                    <div className="bg-white p-4 rounded-2xl border border-slate-100">
                      <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest mb-1">Account / Number</p>
                      <p className="text-lg font-black text-slate-900 tracking-tight">{m.accountNumber}</p>
                    </div>

                    {m.iban && (
                      <div className="bg-white p-4 rounded-2xl border border-slate-100">
                        <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest mb-1">IBAN</p>
                        <p className="text-xs font-mono font-bold text-slate-700 break-all">{m.iban}</p>
                      </div>
                    )}

                    {m.qrCodeUrl && (
                      <div className="aspect-square bg-white rounded-2xl border border-slate-100 p-2 overflow-hidden flex items-center justify-center">
                         <img src={m.qrCodeUrl} alt="QR Code" className="max-w-full max-h-full object-contain" referrerPolicy="no-referrer" />
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {paymentMethods.length === 0 && (
                <div className="col-span-full py-20 text-center bg-slate-50 rounded-[2rem] border-2 border-dashed border-slate-200">
                   <div className="bg-white p-4 rounded-full shadow-sm inline-block mb-3">
                     <CreditCard size={32} className="text-slate-200" />
                   </div>
                   <p className="text-slate-400 font-bold text-sm uppercase tracking-widest">No payment methods configured yet</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {activeTab === 'inventory' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 text-slate-800">
                  <FileSearch className="text-emerald-600" size={24} />
                  <h3 className="font-bold">General Inventory Sync</h3>
                </div>
                {Object.keys(duplicateProducts).some(k => duplicateProducts[k] > 1) && (
                  <button 
                    onClick={handleMergeDuplicates}
                    className="flex items-center gap-2 px-3 py-1.5 bg-red-50 text-red-600 rounded-lg text-[10px] font-bold hover:bg-red-100 transition-all border border-red-100"
                  >
                    <Layers size={12} /> Merge All Duplicates
                  </button>
                )}
              </div>
              <p className="text-sm text-slate-500 leading-relaxed">
                Upload a PDF file to update existing product stock or add new products. 
                Prices will not be affected. New products default to "Accessories".
              </p>
              <label className="block w-full cursor-pointer">
                <div className="w-full bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl p-8 flex flex-col items-center justify-center gap-2 hover:bg-emerald-50 hover:border-emerald-200 transition-all">
                  <Upload className="text-slate-400" />
                  <span className="text-sm font-bold text-slate-600">Choose PDF Stock List</span>
                  <input 
                    type="file" 
                    accept="application/pdf" 
                    className="hidden" 
                    onChange={(e) => e.target.files?.[0] && parseInventoryPDF(e.target.files[0])} 
                  />
                </div>
              </label>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4 border-l-4 border-l-orange-500">
              <div className="flex items-center gap-3 text-slate-800">
                <Layers className="text-orange-600" size={24} />
                <h3 className="font-bold">Speakers Category Sync</h3>
              </div>
              <p className="text-sm text-slate-500 leading-relaxed">
                Specific uploader for the Speakers category. 
                New products from this sync will be automatically categorized as "Speakers".
              </p>
              <label className="block w-full cursor-pointer">
                <div className="w-full bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl p-8 flex flex-col items-center justify-center gap-2 hover:bg-orange-50 hover:border-orange-200 transition-all">
                  <Upload className="text-slate-400" />
                  <span className="text-sm font-bold text-slate-600">Choose Speaker PDF</span>
                  <input 
                    type="file" 
                    accept="application/pdf" 
                    className="hidden" 
                    onChange={(e) => e.target.files?.[0] && parseInventoryPDF(e.target.files[0], 'Speakers')} 
                  />
                </div>
              </label>
            </div>
          </div>

          {(isUpdatingInventory || inventoryLogs.length > 0) && (
            <div className="bg-slate-900 rounded-[2rem] p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-white font-bold flex items-center gap-2">
                  {isUpdatingInventory ? <RefreshCw className="animate-spin text-emerald-400" size={18} /> : <FileText className="text-emerald-400" size={18} />}
                  Sync Logs
                </h4>
                <button onClick={() => setInventoryLogs([])} className="text-slate-500 hover:text-white transition-colors text-xs font-bold uppercase tracking-widest">Clear Logs</button>
              </div>
              <div className="max-h-[300px] overflow-y-auto space-y-2 pr-2 font-mono text-xs">
                {inventoryLogs.map((log, i) => (
                  <div key={i} className={`p-2 rounded-lg ${log.type === 'error' ? 'bg-red-500/10 text-red-400' : log.type === 'warn' ? 'bg-orange-500/10 text-orange-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
                    [{new Date().toLocaleTimeString()}] {log.msg}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'products' && (
        <div className="space-y-6">
          {/* Drawer for Add/Edit Form */}
          <AnimatePresence>
            {(isAddingProduct || editingProduct) && (
              <div className="fixed inset-0 z-[110] flex justify-end">
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => { setEditingProduct(null); setIsAddingProduct(false); }}
                  className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
                />
                <motion.div 
                  initial={{ x: '100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '100%' }}
                  transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                  className="relative w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col"
                >
                  <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                    <div>
                      <h3 className="text-xl font-black text-slate-800 tracking-tight">
                        {editingProduct ? 'Update Item' : 'New Catalog Item'}
                      </h3>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        Manage your inventory catalog
                      </p>
                    </div>
                    <button 
                      onClick={() => { setEditingProduct(null); setIsAddingProduct(false); }}
                      className="p-2 hover:bg-white rounded-xl transition-all text-slate-400 hover:text-red-500 shadow-sm border border-transparent hover:border-slate-200"
                    >
                      <X size={20}/>
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-6 space-y-8 custom-scrollbar">
                    <form onSubmit={editingProduct ? handleUpdateProduct : handleAddProduct} id="productForm" className="space-y-6">
                      {/* Image Preview */}
                      <div className="flex justify-center">
                        <div className="w-32 h-32 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200 overflow-hidden flex items-center justify-center relative group">
                          {((editingProduct ? editingProduct.imageUrl : newProduct.imageUrl)) ? (
                            <img 
                              src={editingProduct ? editingProduct.imageUrl : newProduct.imageUrl} 
                              className="w-full h-full object-cover" 
                              alt="Preview" 
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <ImagePlus size={32} className="text-slate-300" />
                          )}
                          <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <span className="text-[10px] font-bold text-white uppercase">URL Preview</span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-6">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 leading-none">Product Title</label>
                          <input 
                            type="text"
                            required
                            value={editingProduct ? editingProduct.name : newProduct.name}
                            onChange={(e) => editingProduct ? setEditingProduct({ ...editingProduct, name: e.target.value }) : setNewProduct({ ...newProduct, name: e.target.value })}
                            className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-slate-700 shadow-sm"
                            placeholder="e.g. Premium Wireless Earbuds"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 leading-none">Sale Price (PKR)</label>
                            <input 
                              type="number"
                              required
                              value={editingProduct ? editingProduct.price : (newProduct.price || '')}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value) || 0;
                                editingProduct ? setEditingProduct({ ...editingProduct, price: val }) : setNewProduct({ ...newProduct, price: val })
                              }}
                              className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-black text-emerald-600 shadow-sm"
                              placeholder="0"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 leading-none">Delivery Fee</label>
                            <input 
                              type="number"
                              value={editingProduct ? editingProduct.deliveryCharges : (newProduct.deliveryCharges || '')}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value) || 0;
                                editingProduct ? setEditingProduct({ ...editingProduct, deliveryCharges: val }) : setNewProduct({ ...newProduct, deliveryCharges: val })
                              }}
                              className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all font-bold text-orange-500 shadow-sm"
                              placeholder="0"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 leading-none">Stock Level</label>
                            <input 
                              type="number"
                              required
                              value={editingProduct ? editingProduct.stock : (newProduct.stock || '')}
                              onChange={(e) => {
                                const val = parseInt(e.target.value) || 0;
                                editingProduct ? setEditingProduct({ ...editingProduct, stock: val }) : setNewProduct({ ...newProduct, stock: val })
                              }}
                              className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-slate-700 shadow-sm"
                              placeholder="0"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 leading-none">Catalog Category</label>
                            <select 
                              value={editingProduct ? editingProduct.category : newProduct.category}
                              onChange={(e) => editingProduct ? setEditingProduct({ ...editingProduct, category: e.target.value }) : setNewProduct({ ...newProduct, category: e.target.value })}
                              className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-bold text-slate-700 shadow-sm appearance-none"
                            >
                              {categories.map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 leading-none">Product Image URL</label>
                          <input 
                            type="text"
                            required
                            value={editingProduct ? editingProduct.imageUrl : newProduct.imageUrl}
                            onChange={(e) => editingProduct ? setEditingProduct({ ...editingProduct, imageUrl: e.target.value }) : setNewProduct({ ...newProduct, imageUrl: e.target.value })}
                            className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-medium text-slate-600 shadow-sm text-xs"
                            placeholder="https://..."
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 leading-none">Detailed Description</label>
                          <textarea 
                            value={editingProduct ? editingProduct.description : newProduct.description}
                            onChange={(e) => editingProduct ? setEditingProduct({ ...editingProduct, description: e.target.value }) : setNewProduct({ ...newProduct, description: e.target.value })}
                            className="w-full px-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 transition-all font-medium text-slate-600 shadow-sm min-h-[100px] text-sm"
                            placeholder="Describe features, quality, etc..."
                          />
                        </div>

                        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                          <label className="flex items-center gap-3 cursor-pointer group">
                            <div className="relative flex items-center">
                              <input 
                                type="checkbox"
                                checked={editingProduct ? (editingProduct.isDeliveryAvailable !== false) : (newProduct.isDeliveryAvailable !== false)}
                                onChange={(e) => editingProduct 
                                  ? setEditingProduct({ ...editingProduct, isDeliveryAvailable: e.target.checked }) 
                                  : setNewProduct({ ...newProduct, isDeliveryAvailable: e.target.checked })
                                }
                                className="w-5 h-5 rounded-lg text-emerald-600 outline-none focus:ring-4 focus:ring-emerald-500/10 border-slate-300"
                              />
                            </div>
                            <div className="flex flex-col">
                              <span className="text-[10px] font-black text-slate-700 uppercase tracking-widest">Available for Delivery</span>
                              <span className="text-[9px] text-slate-400">Toggle if this product can be shipped to customers.</span>
                            </div>
                          </label>
                        </div>
                      </div>
                    </form>
                  </div>

                  <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex gap-3">
                    <button 
                      type="button"
                      onClick={() => { setEditingProduct(null); setIsAddingProduct(false); }}
                      className="flex-1 px-6 py-4 bg-white border border-slate-200 text-slate-600 rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-slate-100 transition-all shadow-sm"
                    >
                      Dismiss
                    </button>
                    <button 
                      type="submit"
                      form="productForm"
                      className="flex-3 px-6 py-4 bg-emerald-600 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-200"
                    >
                      {editingProduct ? 'Save Changes' : 'Initialize Product'}
                    </button>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-2">
            <div>
               <h3 className="text-2xl font-black text-slate-800 tracking-tight">
                {productFilter === 'out_of_stock' ? 'Out of Stock Items' : 'Inventory Catalog'}
              </h3>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Manage and track your products</p>
            </div>
            
            <div className="flex items-center gap-3">
              {productFilter !== 'all' && (
                <button 
                  onClick={() => setProductFilter('all')}
                  className="px-4 py-2 bg-slate-100 text-slate-600 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-200 transition-all"
                >
                  <RefreshCw size={12} className="inline mr-2" /> Reset Filters
                </button>
              )}
              <button 
                onClick={() => { setEditingProduct(null); setIsAddingProduct(true); }}
                className="flex items-center gap-2 px-6 py-3 bg-slate-900 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-emerald-600 transition-all shadow-lg active:scale-95"
              >
                <Plus size={16} strokeWidth={3} />
                Add New Product
              </button>
            </div>
          </div>
          
          <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest"><Hash size={12} className="inline mr-1"/> S.No</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Product Details</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Stock</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {products
                    .filter(p => productFilter === 'all' || !p.stock || p.stock <= 0)
                    .sort((a,b) => a.name.localeCompare(b.name)).map((p, index) => {
                      const isDuplicate = duplicateProducts[p.name.trim().toLowerCase()] > 1;
                      return (
                        <tr key={p.id} className={`hover:bg-slate-50/50 transition-colors group ${isDuplicate ? 'bg-red-50/50' : ''}`}>
                          <td className="px-6 py-4 text-xs font-bold text-slate-400 w-16">{index + 1}</td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-4">
                              <div className="w-12 h-12 bg-slate-50 rounded-xl overflow-hidden flex-shrink-0 border border-slate-100">
                                <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover transition-transform group-hover:scale-110" referrerPolicy="no-referrer" />
                              </div>
                              <div>
                                <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                                  {p.name}
                                  {isDuplicate && (
                                    <span className="text-[9px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded-md font-bold uppercase tracking-wider animate-pulse flex items-center gap-1">
                                      <AlertCircle size={8} /> Double Exists
                                    </span>
                                  )}
                                </h4>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className="text-[10px] text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded uppercase font-bold tracking-wider">{p.category}</span>
                                  <span className="text-xs font-bold text-emerald-600 tracking-tight">Rs. {p.price.toLocaleString()}</span>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <span className={`text-sm font-black px-3 py-1 rounded-lg ${p.stock === 0 ? 'bg-red-50 text-red-600' : p.stock !== undefined && p.stock <= 5 ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'}`}>
                              {p.stock || 0}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button onClick={() => setEditingProduct(p)} className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all" title="Edit"><Edit size={16} /></button>
                              <button onClick={() => handleDeleteProduct(p.id)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all" title="Delete"><Trash2 size={16} /></button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
      )}

      {activeTab === 'categories' && (
        <div className="max-w-2xl mx-auto space-y-8">
          <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm space-y-6">
            <h3 className="text-xl font-bold text-slate-800">
              {editingCategory ? 'Edit Category' : 'Manage Categories'}
            </h3>
            <form onSubmit={editingCategory ? handleUpdateCategory : handleAddCategory} className="flex gap-3">
              <input 
                type="text"
                placeholder="Category name"
                value={editingCategory ? editingCategory.newName : newCategory}
                onChange={(e) => editingCategory ? setEditingCategory({ ...editingCategory, newName: e.target.value }) : setNewCategory(e.target.value)}
                className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
              />
              <div className="flex gap-2">
                {editingCategory && (
                  <button 
                    type="button"
                    onClick={() => setEditingCategory(null)}
                    className="bg-slate-100 text-slate-600 px-6 py-3 rounded-xl font-bold hover:bg-slate-200 transition-all"
                  >
                    Cancel
                  </button>
                )}
                <button 
                  type="submit"
                  className="bg-emerald-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-emerald-700 transition-all"
                >
                  {editingCategory ? 'Update' : 'Add Category'}
                </button>
              </div>
            </form>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {categories.map(c => (
              <div key={c} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between group">
                <span className="font-bold text-slate-700">{c}</span>
                <div className="flex items-center gap-1 transition-all">
                  <button 
                    onClick={() => setEditingCategory({ oldName: c, newName: c })}
                    className="p-2 text-slate-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all"
                  >
                    <Edit size={18} />
                  </button>
                  <button 
                    onClick={() => handleDeleteCategory(c)}
                    className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'pricelist' && (
        <div className="space-y-6">
          <section className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-emerald-50 p-2 rounded-xl">
                  <FileText className="text-emerald-600" size={24} />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-800">Product Price List</h3>
                  <p className="text-xs text-slate-400">Edit prices and stock levels directly below.</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={() => generatePDF(products)}
                  className="flex items-center gap-2 bg-slate-100 text-slate-600 px-4 py-2 rounded-xl text-sm font-bold hover:bg-slate-200 transition-all"
                >
                  <Download size={16} />
                  Download PDF
                </button>
              </div>
            </div>
            
            <div className="overflow-x-auto rounded-2xl border border-slate-100">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold tracking-wider">
                  <tr>
                    <th className="px-6 py-4">Product Name</th>
                    <th className="px-6 py-4">Category</th>
                    <th className="px-6 py-4">Price (PKR)</th>
                    <th className="px-6 py-4">Delivery</th>
                    <th className="px-6 py-4">Stock</th>
                    <th className="px-6 py-4">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map(p => (
                    <BulkUpdateRow 
                      key={p.id} 
                      product={p} 
                      showCategory 
                      isAuthorized={isAuthorized}
                      authorizedId={authorizedId}
                      authorizedRole={authorizedRole}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {activeTab === 'approvals' && (
        <div className="space-y-6">
          <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm space-y-6">
            <div className="flex items-center gap-3">
              <div className="bg-amber-50 p-2 rounded-xl text-amber-600">
                <ShieldCheck size={20} />
              </div>
              <h3 className="text-xl font-bold text-slate-800">Approval Queue</h3>
            </div>
            {changeRequests.filter(r => r.status === 'pending').length === 0 ? (
              <div className="text-center py-20 bg-slate-50 rounded-3xl border border-dashed border-slate-200">
                <p className="text-slate-400 font-medium">No pending requests at the moment.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {changeRequests.filter(r => r.status === 'pending').map(req => (
                  <div key={req.id} className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4 hover:border-emerald-200 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`text-[9px] font-black uppercase px-2 py-1 rounded-lg ${
                          req.type === 'add' ? 'bg-emerald-100 text-emerald-600' : 
                          req.type === 'edit' ? 'bg-blue-100 text-blue-600' : 'bg-red-100 text-red-600'
                        }`}>
                          {req.type} PRODUCT
                        </span>
                        <span className="text-[10px] text-slate-400 font-bold">{new Date(req.timestamp).toLocaleDateString()}</span>
                      </div>
                    </div>
                    
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-slate-800">
                        {req.type === 'add' ? `Add: ${req.data.name}` : 
                         req.type === 'edit' ? `Update: ${req.data.name || req.targetId}` : `Action: Delete Product`}
                      </p>
                      <p className="text-xs text-slate-500">Requested by Admin</p>
                    </div>

                    <div className="flex items-center gap-3 pt-2">
                      <button 
                        onClick={() => handleApproveRequest(req)}
                        className="flex-1 bg-emerald-600 text-white py-2.5 rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all"
                      >
                        Approve Change
                      </button>
                      <button 
                         onClick={() => handleRejectRequest(req.id)}
                         className="flex-1 bg-white border border-slate-200 text-slate-600 py-2.5 rounded-xl text-xs font-bold hover:bg-slate-50 transition-all"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'parties' && (
        <div className="space-y-8">
           <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Left: Party List & Add */}
              <div className="lg:col-span-1 space-y-6">
                 <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
                    <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                       <Plus className="text-emerald-600" size={20} /> Add New Party
                    </h3>
                    <form onSubmit={async (e) => {
                      e.preventDefault();
                      if (!newParty.name) return;
                      try {
                        // Ensure session is synced before write
                        if (auth.currentUser && isAuthorized && authorizedId && authorizedRole) {
                          await setDoc(doc(db, 'users', auth.currentUser.uid), {
                            uid: auth.currentUser.uid,
                            email: authorizedId.includes('@') ? authorizedId : `${authorizedId}@admin.portal`,
                            role: authorizedRole,
                            lastActive: Date.now()
                          }, { merge: true });
                          await new Promise(resolve => setTimeout(resolve, 300));
                        }
                        
                        await addDoc(collection(db, 'parties'), {
                          ...newParty,
                          balance: 0,
                          createdAt: Date.now()
                        });
                        setNewParty({ name: '', address: '', phone: '' });
                        alert('Party created!');
                      } catch (e) { 
                        alert(`FAILED TO ADD PARTY:\n${handleFirestoreError(e, 'create', 'parties')}`); 
                      }
                    }} className="space-y-3">
                       <input 
                         type="text" 
                         placeholder="Party / Trader Name" 
                         value={newParty.name}
                         onChange={e => setNewParty({...newParty, name: e.target.value})}
                         className="w-full px-4 py-2 bg-slate-50 border border-slate-100 rounded-xl text-sm outline-none focus:border-emerald-500"
                       />
                       <input 
                         type="text" 
                         placeholder="Address" 
                         value={newParty.address}
                         onChange={e => setNewParty({...newParty, address: e.target.value})}
                         className="w-full px-4 py-2 bg-slate-50 border border-slate-100 rounded-xl text-sm outline-none focus:border-emerald-500"
                       />
                       <input 
                         type="text" 
                         placeholder="Phone" 
                         value={newParty.phone}
                         onChange={e => setNewParty({...newParty, phone: e.target.value})}
                         className="w-full px-4 py-2 bg-slate-50 border border-slate-100 rounded-xl text-sm outline-none focus:border-emerald-500"
                       />
                       <button type="submit" className="w-full bg-emerald-600 text-white py-2.5 rounded-xl font-bold text-sm hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-50">Create Party</button>
                    </form>
                 </div>

                 <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-sm space-y-3">
                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-2 mb-2">Registered Parties</h4>
                    <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1 custom-scrollbar">
                       {parties.map(p => (
                         <div 
                           key={p.id}
                           className={`group relative w-full p-4 rounded-2xl border transition-all ${selectedLedgerParty?.id === p.id ? 'bg-emerald-50 border-emerald-200 shadow-sm' : 'bg-white border-slate-50 hover:border-slate-200'}`}
                         >
                            <div className="cursor-pointer" onClick={() => setSelectedLedgerParty(p)}>
                               <div className="flex justify-between items-start">
                                  <p className="font-bold text-slate-800">{p.name}</p>
                                  <span className={`text-xs font-black ${p.balance > 0 ? 'text-red-500' : 'text-emerald-600'}`}>Rs. {(p.balance || 0).toLocaleString()}</span>
                               </div>
                               <p className="text-[10px] text-slate-400 mt-1 truncate">{p.address || 'No address'}</p>
                            </div>
                            <div className="flex items-center gap-1">
                               <button 
                                 onClick={(e) => {
                                   e.stopPropagation();
                                   const n = prompt('Edit Name:', p.name);
                                   const a = prompt('Edit Address:', p.address || '');
                                   const ph = prompt('Edit Phone:', p.phone || '');
                                   if(n !== null) updateDoc(doc(db, 'parties', p.id), { name: n, address: a, phone: ph });
                                 }}
                                 className="p-1 px-1.5 bg-white border border-slate-200 rounded text-[9px] font-black uppercase hover:bg-emerald-50 hover:text-emerald-600 transition-all"
                               >
                                  Edit
                               </button>
                               <button 
                                 onClick={(e) => {
                                   e.stopPropagation();
                                   if(confirm('Are you sure you want to delete this party? All related ledger entries will remain but become unlinked.')) deleteDoc(doc(db, 'parties', p.id));
                                 }}
                                 className="p-1 px-1.5 bg-white border border-slate-200 rounded text-[9px] font-black uppercase text-red-500 hover:bg-red-50 transition-all"
                               >
                                  Delete
                               </button>
                            </div>
                         </div>
                       ))}
                       {parties.length === 0 && <p className="text-center py-10 text-xs text-slate-400 font-bold">No parties found</p>}
                    </div>
                 </div>
              </div>

              {/* Right: Ledger Report */}
              <div className="lg:col-span-2">
                 {selectedLedgerParty ? (
                    <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm overflow-hidden flex flex-col min-h-[700px]">
                       <div className="p-8 bg-slate-900 text-white flex justify-between items-center">
                          <div className="space-y-1">
                             <h3 className="text-2xl font-black">{selectedLedgerParty.name} Ledger</h3>
                             <p className="text-slate-400 text-xs font-medium">Tracking all transactions and payments</p>
                          </div>
                          <div className="text-right">
                             <p className="text-[10px] uppercase font-black tracking-widest opacity-60">Current Payable</p>
                             <p className={`text-2xl font-black ${(selectedLedgerParty.balance || 0) > 0 ? 'text-red-400' : 'text-emerald-400'}`}>Rs. {(selectedLedgerParty.balance || 0).toLocaleString()}</p>
                          </div>
                       </div>

                       <div className="flex-1 p-8 space-y-6">
                          <div className="flex items-center justify-between">
                             <h4 className="font-bold text-slate-800">Transaction History</h4>
                             <button 
                               onClick={() => {
                                 const amount = prompt('Enter payment amount:');
                                 if (amount) {
                                   handleRecordPayment(selectedLedgerParty.id, parseFloat(amount));
                                 }
                               }}
                               className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-50"
                             >
                                <Plus size={14} /> Record Payment
                             </button>
                          </div>

                          <div className="overflow-x-auto rounded-2xl border border-slate-100">
                             <table className="w-full text-left">
                                <thead className="bg-slate-50 text-[10px] font-black uppercase text-slate-400 tracking-widest border-b border-slate-100">
                                   <tr>
                                      <th className="px-6 py-4">Date</th>
                                      <th className="px-6 py-4">Description</th>
                                      <th className="px-6 py-4">Type</th>
                                      <th className="px-6 py-4 text-right">Debit / Credit</th>
                                      <th className="px-6 py-4 text-right">Balance</th>
                                   </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                   {ledgerEntries.map(entry => (
                                     <tr key={entry.id} className="text-sm hover:bg-slate-50/50 transition-colors">
                                        <td className="px-6 py-4 font-medium text-slate-500">{new Date(entry.date).toLocaleDateString()}</td>
                                        <td className="px-6 py-4">
                                           <div className="space-y-0.5">
                                              <p className="font-bold text-slate-800">{entry.description}</p>
                                              {entry.orderId && <p className="text-[10px] text-slate-400">Order ID: {entry.orderId}</p>}
                                           </div>
                                        </td>
                                        <td className="px-6 py-4">
                                           <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${entry.type === 'sale' ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'}`}>
                                              {entry.type}
                                           </span>
                                        </td>
                                        <td className={`px-6 py-4 text-right font-bold ${entry.amount > 0 ? 'text-red-500' : 'text-emerald-600'}`}>
                                           {entry.amount > 0 ? `+${entry.amount.toLocaleString()}` : entry.amount.toLocaleString()}
                                        </td>
                                        <td className="px-6 py-4 text-right font-black text-slate-900">Rs. {(entry.balanceAfter || 0).toLocaleString()}</td>
                                     </tr>
                                   ))}
                                   {ledgerEntries.length === 0 && (
                                     <tr>
                                       <td colSpan={5} className="px-6 py-20 text-center text-slate-400 text-xs font-bold uppercase tracking-widest">No entries yet</td>
                                     </tr>
                                   )}
                                </tbody>
                             </table>
                          </div>
                       </div>
                    </div>
                 ) : (
                    <div className="bg-slate-50 rounded-[2rem] border-2 border-dashed border-slate-200 h-full flex flex-col items-center justify-center text-slate-400 gap-4 min-h-[700px]">
                       <div className="bg-white p-6 rounded-full shadow-sm">
                          <FileSearch size={48} className="text-slate-200" />
                       </div>
                       <p className="font-bold text-sm">Select a party to view their ledger and history</p>
                    </div>
                )}
             </div>
           </div>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="space-y-8">
          {/* Master Account Credential Change */}
          {isSuperAdmin && (
            <div className="bg-slate-900 p-8 rounded-[2rem] text-white shadow-2xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:scale-125 transition-transform duration-700">
                 <ShieldCheck size={120} />
              </div>
              <div className="relative space-y-6">
                <div className="flex items-center gap-3">
                  <div className="bg-emerald-500 p-3 rounded-2xl text-white shadow-lg">
                     <Settings size={24} />
                  </div>
                  <div>
                    <h3 className="text-2xl font-black">Master Account Settings</h3>
                    <p className="text-slate-400 text-sm">Update login credentials for the primary root administrator.</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-end">
                   <div className="space-y-2">
                     <label className="text-[10px] font-black uppercase tracking-[0.2em] opacity-60">Master Username</label>
                     <input 
                       value={masterCredentials.user}
                       onChange={(e) => setMasterCredentials({...masterCredentials, user: e.target.value})}
                       className="w-full px-5 py-3 bg-white/10 border border-white/10 rounded-2xl text-white outline-none focus:border-emerald-500 transition-all font-bold"
                     />
                   </div>
                   <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-[0.2em] opacity-60">Master Password</label>
                      <input 
                        type="password"
                        value={masterCredentials.pass}
                        onChange={(e) => setMasterCredentials({...masterCredentials, pass: e.target.value})}
                        className="w-full px-5 py-3 bg-white/10 border border-white/10 rounded-2xl text-white outline-none focus:border-emerald-500 transition-all font-bold"
                      />
                   </div>
                   <button 
                     onClick={async () => {
                       try {
                         const masterRef = doc(db, '_settings', 'master_login');
                         await setDoc(masterRef, { ...masterCredentials, type: 'master_credentials' }, { merge: true });
                         alert('Master credentials updated successfully!');
                       } catch (e) {
                         alert('Failed to update credentials. Please ensure you are authorized.');
                       }
                     }}
                     className="bg-emerald-500 text-white px-8 py-3.5 rounded-2xl font-black uppercase tracking-widest hover:bg-emerald-400 transition-all shadow-xl shadow-emerald-500/20 active:scale-95"
                   >
                     Save Changes
                   </button>
                </div>
              </div>
            </div>
          )}

          {/* Custom Auth Accounts Management */}
          <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="bg-emerald-50 p-2 rounded-xl text-emerald-600">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-800">Master Login Accounts</h3>
                  <p className="text-xs text-slate-400">Manage custom ID/Password accounts for your team.</p>
                </div>
              </div>
              
              <div className="flex gap-2">
                {isSuperAdmin && (
                  <button
                    onClick={async () => {
                      if (confirm('CRITICAL: This will delete ALL invoices/orders and reset history. This cannot be undone. Are you absolutely sure?')) {
                        try {
                          const q = query(collection(db, 'orders'));
                          const snap = await getDocs(q);
                          const batch = writeBatch(db);
                          snap.forEach((d) => batch.delete(d.ref));
                          await batch.commit();
                          alert('All invoices deleted successfully.');
                          window.location.reload();
                        } catch (err) {
                          alert('Error: ' + err);
                        }
                      }
                    }}
                    className="px-4 py-2 bg-red-50 text-red-600 rounded-xl text-xs font-black uppercase border border-red-100 hover:bg-red-100 transition-all"
                  >
                    Purge All Invoices
                  </button>
                )}
                <button 
                  onClick={async () => {
                    const username = prompt('Enter Login ID:');
                  const password = prompt('Enter Password:');
                  if (!username || !password) return;
                  try {
                    // Force session sync before write
                    if (auth.currentUser && isAuthorized && authorizedId && authorizedRole) {
                       await setDoc(doc(db, 'users', auth.currentUser.uid), {
                          uid: auth.currentUser.uid,
                          role: authorizedRole,
                          lastActive: Date.now()
                       }, { merge: true });
                       await new Promise(resolve => setTimeout(resolve, 300));
                    }
                    
                    await addDoc(collection(db, 'admin_accounts'), {
                      username,
                      password,
                      role: 'admin'
                    });
                    alert('Admin account created!');
                  } catch (e) {
                    console.error("Admin creation error:", e);
                    alert(`FAILED TO CREATE ACCOUNT:\n${handleFirestoreError(e, 'create', 'admin_accounts')}`);
                  }
                }}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100"
              >
                <Plus size={14} /> Create Account
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
               {/* Super Admin Static View - Only visible/manageable if you are the root admin */}
               {authorizedId === 'admin' && (
                 <div className="p-5 bg-slate-900 rounded-3xl text-white space-y-3 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-125 transition-transform duration-500">
                      <ShieldCheck size={64} />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">Master Super Admin</span>
                      <ShieldCheck size={16} className="text-emerald-400" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-bold opacity-60">ID: <span className="text-white">admin</span></p>
                      <p className="text-sm font-bold opacity-60">Pass: <span className="text-white">Kashf123</span></p>
                    </div>
                    <p className="text-[10px] text-slate-400 pt-2 italic border-t border-white/10">Root access account (Visible only to root)</p>
                 </div>
               )}

               {/* Dynamic Accounts */}
               {adminAccounts.map(acc => (
                 <div key={acc.id} className="p-5 bg-white border border-slate-100 rounded-3xl shadow-sm space-y-3 hover:border-emerald-200 transition-all group">
                   <div className="flex items-center justify-between">
                     <button 
                       onClick={() => handleUpdateAdminRole(acc.id, acc.username, acc.role)}
                       className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full ${acc.role === 'super_admin' ? 'bg-purple-50 text-purple-600' : 'bg-blue-50 text-blue-600'}`}
                     >
                       {acc.role.replace('_', ' ')}
                     </button>
                     <div className="flex items-center gap-1">
                       <button 
                         onClick={() => handleChangePassword(acc.id, acc.username)}
                         className="p-1.5 text-slate-300 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all"
                         title="Change Password"
                       >
                         <ShieldCheck size={14} />
                       </button>
                       <button 
                         onClick={async () => {
                           if (window.confirm(`Delete admin account for "${acc.username}"?`)) {
                             await deleteDoc(doc(db, 'admin_accounts', acc.id));
                           }
                         }}
                         className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                         title="Delete Account"
                       >
                         <Trash2 size={14} />
                       </button>
                     </div>
                   </div>
                   <div className="space-y-1">
                     <p className="text-sm font-bold text-slate-800">ID: {acc.username}</p>
                     <p className="text-sm font-medium text-slate-400">Password: ••••••••</p>
                   </div>
                 </div>
               ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'orders' && (
        <div className="space-y-6">
          {/* POS Trigger */}
          <div className="bg-emerald-600 p-6 rounded-3xl shadow-lg shadow-emerald-100 flex items-center justify-between group overflow-hidden relative">
             <div className="absolute -right-4 -bottom-4 text-white/10 group-hover:scale-110 transition-transform duration-700">
                <ShoppingCart size={120} />
             </div>
             <div className="space-y-1 relative">
                <h3 className="text-xl font-bold text-white">Direct Sales (POS)</h3>
                <p className="text-emerald-100 text-xs font-medium">Create and print bills for walk-in customers instantly.</p>
             </div>
             <button 
               onClick={handleOpenPOS}
               className="bg-white text-emerald-600 px-6 py-3 rounded-2xl font-black uppercase tracking-widest hover:bg-emerald-50 transition-all shadow-xl active:scale-95 relative"
             >
               New POS Sale
             </button>
          </div>

          {/* Admin Order Search */}
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="bg-blue-50 p-2 rounded-xl text-blue-600">
                  <Search size={20} />
                </div>
                <h3 className="font-bold text-slate-800 text-sm">Find Order</h3>
              </div>
              <button 
                onClick={handleClearAllOrders}
                className="bg-red-50 text-red-600 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-100 transition-all flex items-center gap-2"
              >
                <Trash2 size={14} />
                Clear All History
              </button>
            </div>
            <div className="flex gap-3">
              <input 
                type="text"
                placeholder="Enter Short Order ID or Phone..."
                value={adminOrderSearch}
                onChange={(e) => setAdminOrderSearch(e.target.value)}
                className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
              />
              <button 
                onClick={handleAdminOrderSearch}
                disabled={isSearching}
                className="bg-blue-600 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 disabled:opacity-50 text-sm"
              >
                {isSearching ? <RefreshCw size={16} className="animate-spin" /> : 'Search'}
              </button>
              {searchResults && (
                <button 
                  onClick={() => {
                    setSearchResults(null);
                    setAdminOrderSearch('');
                  }}
                  className="px-4 py-2.5 text-slate-400 hover:text-slate-600 text-sm font-medium"
                >
                  Clear Results
                </button>
              )}
            </div>
          </div>

              <AnimatePresence>
                {(() => {
                  const baseList = searchResults || initialOrders || [];
                  const filtered = baseList
                    .slice()
                    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
                    .filter(order => {
                      if (!adminOrderSearch || searchResults) return true;
                      const searchLower = adminOrderSearch.toUpperCase();
                      const idMatch = (order.id || '').toUpperCase().includes(searchLower);
                      const phoneMatch = (order.customerPhone || '').includes(adminOrderSearch);
                      const nameMatch = (order.customerName || '').toUpperCase().includes(searchLower);
                      return idMatch || phoneMatch || nameMatch;
                    });
                  
                  if (filtered.length === 0) {
                    return (
                      <div className="bg-white p-12 rounded-3xl border border-dashed border-slate-200 flex flex-col items-center justify-center text-center space-y-3">
                        <div className="bg-slate-50 p-4 rounded-full text-slate-300">
                          <Package size={48} />
                        </div>
                        <div>
                          <p className="text-slate-800 font-bold">No orders found</p>
                          <p className="text-slate-400 text-xs">Try adjusting your search or check if orders exist.</p>
                        </div>
                      </div>
                    );
                  }

                  return filtered.map(order => (
                    <motion.div 
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      key={order.id} 
                      className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-6"
                    >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-lg text-slate-800">{order.customerName}</h4>
                    {order.status === 'delivered' && (
                      <span className="text-[10px] bg-emerald-500 text-white px-2 py-0.5 rounded-full font-black uppercase tracking-widest flex items-center gap-1">
                        <Check size={10} /> DIRECT SALE / POS
                      </span>
                    )}
                    <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">ID: {(order.id || '').slice(-6)}</span>
                    <button
                      onClick={() => generateBillPDF(order)}
                      className="p-1.5 text-slate-300 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all ml-2"
                      title="Print Bill"
                    >
                      <Printer size={16} />
                    </button>
                    <button 
                      onClick={() => {
                        const newName = prompt('Edit Customer Name:', order.customerName);
                        const newPhone = prompt('Edit Customer Phone:', order.customerPhone);
                        const newAddress = prompt('Edit Customer Address:', order.customerAddress);
                        const newRemarks = prompt('Edit Remarks:', order.remarks || '');
                        
                        if (newName !== null) {
                          handleUpdateOrder(order.id, { 
                            customerName: newName, 
                            customerPhone: newPhone || '', 
                            customerAddress: newAddress || '',
                            remarks: newRemarks || ''
                          });
                        }
                      }}
                      className="p-1.5 text-slate-300 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all ml-1"
                      title="Edit Order Info"
                    >
                      <Edit size={16} />
                    </button>
                    <button 
                      onClick={() => handleDeleteOrder(order.id)}
                      className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all ml-1"
                      title="Delete Order"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1"><Phone size={12} /> {order.customerPhone}</span>
                    <span className="flex items-center gap-1"><MapPin size={12} /> {order.customerAddress}</span>
                    <span className="flex items-center gap-1">
                      <Clock size={12} /> 
                      {new Date(order.timestamp).toLocaleString(undefined, { 
                        dateStyle: 'medium',
                        timeStyle: 'short' 
                      })}
                    </span>
                  </div>
                </div>
                
                <div className="flex items-center gap-3">
                  <div className={`flex items-center gap-2 p-1 rounded-xl border transition-all ${
                    order.status === 'shipped' && !order.trackingId 
                      ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-200' 
                      : 'bg-slate-50 border-slate-200'
                  }`}>
                    <input 
                      type="text"
                      placeholder={order.status === 'shipped' ? "Enter Tracking ID!" : "Tracking ID"}
                      defaultValue={order.trackingId || ''}
                      onBlur={(e) => {
                        if (e.target.value !== (order.trackingId || '')) {
                          handleUpdateTrackingId(order.id, e.target.value);
                        }
                      }}
                      className="px-3 py-1.5 bg-transparent text-xs font-medium outline-none w-32"
                    />
                  </div>
                  <select 
                    value={order.status}
                    onChange={(e) => handleUpdateOrderStatus(order.id, e.target.value as any)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider outline-none border transition-all ${
                      order.status === 'delivered' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                      order.status === 'confirmed' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                      order.status === 'ready_to_ship' ? 'bg-indigo-50 text-indigo-600 border-indigo-100' :
                      order.status === 'shipped' ? 'bg-purple-50 text-purple-600 border-purple-100' :
                      order.status === 'cancelled' ? 'bg-red-50 text-red-600 border-red-100' :
                      'bg-amber-50 text-amber-600 border-amber-100'
                    }`}
                  >
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="ready_to_ship">Ready to Ship</option>
                    <option value="shipped">Shipped</option>
                    <option value="delivered">Delivered</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              <div className="bg-slate-50 rounded-2xl p-4 space-y-3">
                <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Order Items</h5>
                <div className="divide-y divide-slate-200/50">
                  {(order.items || []).map((item, i) => (
                    <div key={i} className="py-2 flex justify-between text-sm">
                      <span className="text-slate-700 font-medium">{item.name} <span className="text-slate-400 text-xs">x{item.quantity}</span></span>
                    <span className="font-bold text-slate-900">Rs. {( (item.price || 0) * (item.quantity || 0) ).toLocaleString()}</span>
                    </div>
                  ))}
                  <div className="py-2 flex justify-between text-sm text-slate-500 border-t border-slate-200 mt-2">
                    <span>Delivery Charges</span>
                    { (order.deliveryCharges || 0) === 0 ? (
                      <span className="text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded text-[10px]">FREE DELIVERY</span>
                    ) : (
                      <span className="font-bold text-slate-900">Rs. {(order.deliveryCharges || 0).toLocaleString()}</span>
                    )}
                  </div>
                  <div className="pt-3 flex justify-between items-center border-t border-slate-200">
                    <span className="font-bold text-slate-800">Total Amount</span>
                    <span className="text-lg font-bold text-emerald-600">Rs. {(order.totalAmount || 0).toLocaleString()}</span>
                  </div>
                </div>
              </div>

              {order.paymentReceiptUrl && (
                <div className="pt-2">
                  <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Payment Receipt</h5>
                  <div className="relative w-32 h-32 rounded-2xl overflow-hidden border border-slate-200 group">
                    <img src={order.paymentReceiptUrl} alt="Receipt" className="w-full h-full object-cover" />
                    <button 
                      onClick={() => window.open(order.paymentReceiptUrl, '_blank')}
                      className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px] font-bold"
                    >
                      View Full
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          ));})()}
        </AnimatePresence>
        </div>
      )}

      {activeTab === 'reports' && (
        <div className="space-y-8 pb-32">
           <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm group hover:shadow-xl transition-all duration-500 hover:-translate-y-1">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2">Period Sales</p>
                <p className="text-3xl font-black text-slate-900 tracking-tighter">
                  Rs {initialOrders.filter(o => {
                    const d = o.orderDate || new Date(o.timestamp).toLocaleDateString('en-CA');
                    return d >= reportStartDate && d <= reportEndDate;
                  }).reduce((sum, o) => sum + (o.totalAmount || 0), 0).toLocaleString()}
                </p>
              </div>
              <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm group hover:shadow-xl transition-all duration-500 hover:-translate-y-1">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-2">Order Count</p>
                <p className="text-3xl font-black text-slate-900 tracking-tighter">
                  {initialOrders.filter(o => {
                    const d = o.orderDate || new Date(o.timestamp).toLocaleDateString('en-CA');
                    return d >= reportStartDate && d <= reportEndDate;
                  }).length}
                </p>
              </div>
              <div className="bg-emerald-500 p-8 rounded-[2rem] text-white shadow-xl shadow-emerald-100 group hover:shadow-2xl transition-all duration-500 hover:-translate-y-1">
                <p className="text-[10px] font-black text-emerald-100 uppercase tracking-[0.2em] mb-2">Cash Collected</p>
                <p className="text-3xl font-black tracking-tighter">
                  Rs {initialOrders.filter(o => {
                    const d = o.orderDate || new Date(o.timestamp).toLocaleDateString('en-CA');
                    return d >= reportStartDate && d <= reportEndDate && o.paymentMode === 'paid';
                  }).reduce((sum, o) => sum + (o.totalAmount || 0), 0).toLocaleString()}
                </p>
              </div>
              <div className="bg-orange-500 p-8 rounded-[2rem] text-white shadow-xl shadow-orange-100 group hover:shadow-2xl transition-all duration-500 hover:-translate-y-1">
                <p className="text-[10px] font-black text-orange-100 uppercase tracking-[0.2em] mb-2">Credit Amount</p>
                <p className="text-3xl font-black tracking-tighter">
                  Rs {initialOrders.filter(o => {
                    const d = o.orderDate || new Date(o.timestamp).toLocaleDateString('en-CA');
                    return d >= reportStartDate && d <= reportEndDate && o.paymentMode === 'credit';
                  }).reduce((sum, o) => sum + (o.totalAmount || 0), 0).toLocaleString()}
                </p>
              </div>
           </div>

           <div className="bg-white p-10 rounded-[3rem] border border-slate-100 shadow-lg space-y-8">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-slate-50">
                 <div className="flex items-center gap-4">
                    <div className="bg-slate-900 p-4 rounded-[1.25rem] text-white shadow-xl">
                       <BarChart3 size={28} />
                    </div>
                    <div>
                       <h3 className="text-2xl font-black text-slate-900 tracking-tight">Sales Analytics</h3>
                       <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Deep dive into your sales & performance</p>
                    </div>
                 </div>

                 <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-2xl border border-slate-100">
                       <input 
                         type="date" 
                         value={reportStartDate} 
                         onChange={(e)=>setReportStartDate(e.target.value)}
                         className="bg-transparent text-xs font-bold text-slate-700 outline-none p-1"
                       />
                       <span className="text-slate-300 font-black text-[10px]">TO</span>
                       <input 
                         type="date" 
                         value={reportEndDate} 
                         onChange={(e)=>setReportEndDate(e.target.value)}
                         className="bg-transparent text-xs font-bold text-slate-700 outline-none p-1"
                       />
                    </div>
                    <select 
                      value={reportPartyId} 
                      onChange={(e)=>setReportPartyId(e.target.value)}
                      className="bg-slate-50 border border-slate-100 rounded-2xl px-5 py-3 text-xs font-bold text-slate-700 outline-none focus:border-emerald-500 transition-all shadow-sm"
                    >
                      <option value="all">All Parties & Walk-ins</option>
                      {parties.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                    <select 
                      value={reportPaymentMode} 
                      onChange={(e)=>setReportPaymentMode(e.target.value as any)}
                      className="bg-slate-50 border border-slate-100 rounded-2xl px-5 py-3 text-xs font-bold text-slate-700 outline-none focus:border-emerald-500 transition-all shadow-sm"
                    >
                      <option value="all">All Payments</option>
                      <option value="paid">Cash (Paid)</option>
                      <option value="credit">Credit (Party)</option>
                    </select>
                 </div>
              </div>

              <div className="overflow-x-auto">
                 <table className="w-full text-left">
                    <thead>
                       <tr className="border-b border-slate-100">
                          <th className="py-5 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] pl-4">Date</th>
                          <th className="py-5 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Invoice</th>
                          <th className="py-5 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Customer / Party</th>
                          <th className="py-5 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Payment</th>
                          <th className="py-5 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] text-right pr-4">Amount</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                       {initialOrders
                        .filter(o => {
                          const oDate = o.orderDate || new Date(o.timestamp).toLocaleDateString('en-CA');
                          const dateMatch = oDate >= reportStartDate && oDate <= reportEndDate;
                          const partyMatch = reportPartyId === 'all' || o.partyId === reportPartyId;
                          const modeMatch = reportPaymentMode === 'all' || o.paymentMode === reportPaymentMode;
                          return dateMatch && partyMatch && modeMatch;
                        })
                        .sort((a, b) => b.timestamp - a.timestamp)
                        .map(order => (
                          <tr key={order.id} className="group hover:bg-slate-50/50 transition-all duration-300">
                             <td className="py-5 pl-4">
                                <span className="text-xs font-bold text-slate-500">
                                   {new Date(order.timestamp).toLocaleDateString()}
                                </span>
                             </td>
                             <td className="py-5">
                                <span className="text-xs font-black text-slate-900 group-hover:text-emerald-600 transition-colors uppercase">
                                   {order.invoiceNumber || order.id.slice(-6)}
                                </span>
                             </td>
                             <td className="py-5">
                                <div className="space-y-0.5">
                                   <p className="text-xs font-black text-slate-800">{order.customerName}</p>
                                   <p className="text-[10px] text-slate-400 font-bold tracking-tight">{order.customerPhone}</p>
                                </div>
                             </td>
                             <td className="py-5">
                                <span className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${
                                   order.paymentMode === 'paid' ? 'bg-emerald-50 text-emerald-600' : 'bg-orange-50 text-orange-600'
                                }`}>
                                   {order.paymentMode === 'paid' ? 'Paid (Cash)' : 'Credit (Party)'}
                                </span>
                             </td>
                             <td className="py-5 text-right pr-4">
                                <span className="text-sm font-black text-slate-900 group-hover:scale-110 transition-transform origin-right inline-block">
                                   Rs {(order.totalAmount || 0).toLocaleString()}
                                </span>
                             </td>
                          </tr>
                       ))}
                    </tbody>
                 </table>
              </div>
           </div>
        </div>
      )}

      <AnimatePresence mode="wait">
        {isPOSOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsPOSOpen(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 30 }}
              className="bg-white w-full h-full lg:max-w-7xl lg:max-h-[92vh] lg:rounded-[2.5rem] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.2)] overflow-hidden relative flex flex-col"
            >
              <div className="px-4 py-3 lg:px-8 lg:py-6 border-b border-slate-100 flex items-center justify-between bg-white sticky top-0 z-10">
                <div className="flex items-center gap-3 lg:gap-4 font-inter">
                  <div className="bg-emerald-500 p-2 lg:p-3 rounded-xl lg:rounded-2xl text-white shadow-lg shadow-emerald-100">
                    <ShoppingCart size={20} className="lg:hidden" />
                    <ShoppingCart size={28} className="hidden lg:block" strokeWidth={2.5} />
                  </div>
                  <div>
                    <h3 className="text-lg lg:text-2xl font-black text-slate-900 tracking-tight">Tayoor POS</h3>
                    <p className="text-[8px] lg:text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-none mt-0.5">
                       INV #{initialOrders.length + 1} | {new Date().toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="lg:hidden flex bg-slate-100 p-1 rounded-xl">
                  <button onClick={() => setPosMobileTab('products')} className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-tighter ${posMobileTab === 'products' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-400'}`}>Items</button>
                  <button onClick={() => setPosMobileTab('cart')} className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-tighter ${posMobileTab === 'cart' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-400'}`}>Cart ({posCart.length})</button>
                  <button onClick={() => setPosMobileTab('checkout')} className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-tighter ${posMobileTab === 'checkout' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-400'}`}>Bill</button>
                </div>

                <div className="flex items-center gap-2 lg:gap-4">
                  <div className="hidden lg:flex flex-col items-end">
                    <span className="text-[10px] uppercase font-black text-slate-400 tracking-widest">Billing Date</span>
                    <input 
                      type="date"
                      value={posDate}
                      onChange={(e) => setPosDate(e.target.value)}
                      className="text-xs font-bold text-slate-600 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100 focus:border-emerald-500 outline-none"
                    />
                  </div>
                  <button onClick={() => setIsPOSOpen(false)} className="p-2 lg:p-3 hover:bg-slate-50 rounded-full transition-all group border border-slate-100">
                    <X size={18} className="text-slate-300 group-hover:text-amber-500 transition-all duration-300 lg:w-5 lg:h-5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-hidden flex flex-col lg:flex-row bg-slate-50/30">
                {posSavedOrder ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-12 space-y-8 animate-in fade-in zoom-in duration-500 bg-white">
                     <div className="relative">
                        <div className="absolute inset-0 bg-emerald-400/20 blur-3xl rounded-full scale-150 animate-pulse"></div>
                        <div className="relative bg-white border-4 border-emerald-500 w-32 h-32 rounded-full flex items-center justify-center text-emerald-500 shadow-2xl">
                           <Check size={64} strokeWidth={3} />
                        </div>
                     </div>
                     
                     <div className="text-center space-y-3">
                        <h3 className="text-4xl font-black text-slate-900 tracking-tight">Sale Processed!</h3>
                        <div className="bg-slate-100 px-4 py-2 rounded-2xl inline-block border border-slate-200">
                          <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest mb-1">Invoice Reference</p>
                          <p className="text-xl font-black text-slate-800 tracking-tighter">{posSavedOrder.invoiceNumber}</p>
                        </div>
                     </div>

                     <div className="flex flex-col w-full max-w-sm gap-4">
                        <button 
                          onClick={() => { generateBillPDF(posSavedOrder, 'print'); }}
                          className="w-full bg-slate-900 text-white py-5 rounded-[2rem] font-black uppercase tracking-[0.2em] hover:bg-slate-800 transition-all shadow-2xl shadow-slate-200 flex items-center justify-center gap-4 group active:scale-95"
                        >
                           <Printer size={24} className="group-hover:rotate-12 transition-transform" /> 
                           Print Bill Receipt
                        </button>

                        <div className="grid grid-cols-2 gap-3">
                           <button 
                             onClick={handleOpenPOS}
                             className="bg-emerald-600 text-white py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-emerald-500 transition-all shadow-xl shadow-emerald-50 flex items-center justify-center gap-2 group"
                           >
                              <Plus size={18} className="group-hover:rotate-90 transition-transform" />
                              New Sale
                           </button>
                           <button 
                             onClick={() => {
                               setPosSavedOrder(null);
                               setIsPOSOpen(false);
                             }}
                             className="bg-slate-100 text-slate-600 py-4 rounded-2xl font-black uppercase tracking-widest hover:bg-slate-200 transition-all flex items-center justify-center gap-2"
                           >
                              <X size={18} />
                              Close
                           </button>
                        </div>
                     </div>
                  </div>
                ) : (
                  <>
                    {/* COLUMN 1: PRODUCT CATALOG */}
                    <div className={`flex-[1.4] flex flex-col h-full bg-white border-r border-slate-100 overflow-hidden ${posMobileTab !== 'products' ? 'hidden lg:flex' : ''}`}>
                       <div className="p-4 border-b border-slate-100 bg-white sticky top-0 z-10">
                          <div className="relative group">
                             <Search className="absolute left-3 top-[13.5px] text-slate-300 group-focus-within:text-emerald-500 transition-colors" size={16} />
                             <input 
                               type="text"
                               placeholder="Quick search products..."
                               value={posItemSearch}
                               onChange={(e) => setPosItemSearch(e.target.value)}
                               className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl outline-none focus:bg-white focus:border-emerald-500 transition-all font-bold text-slate-700 text-xs shadow-sm"
                             />
                          </div>
                       </div>
                       
                       <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 custom-scrollbar">
                          {products
                             .filter(p => !posItemSearch || p.name.toLowerCase().includes(posItemSearch.toLowerCase()) || p.category.toLowerCase().includes(posItemSearch.toLowerCase()))
                             .slice(0, 48)
                             .map(p => (
                               <button 
                                 key={p.id}
                                 onClick={() => {
                                   setPosCart(prev => {
                                     const existing = prev.find(item => item.id === p.id);
                                     if (existing) return prev.map(item => item.id === p.id ? { ...item, quantity: item.quantity + 1 } : item);
                                     return [...prev, { ...p, quantity: 1 }];
                                   });
                                 }}
                                 className="p-2.5 bg-white border border-slate-200 rounded-xl flex flex-col gap-2 text-left hover:border-emerald-500 hover:shadow-md transition-all group relative active:scale-95"
                               >
                                 <div className="w-full aspect-square bg-slate-50 rounded-lg overflow-hidden relative border border-slate-100">
                                   <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" referrerPolicy="no-referrer" />
                                   {p.stock <= 5 && (
                                     <span className="absolute top-1 right-1 bg-red-500 text-white text-[7px] font-black px-1.5 py-0.5 rounded-full z-10 animate-pulse">Low Stock</span>
                                   )}
                                 </div>
                                 <div className="min-w-0">
                                   <h4 className="font-bold text-slate-800 text-[9.5px] leading-tight truncate">{p.name}</h4>
                                   <p className="text-[9px] font-black text-emerald-600 mt-1 uppercase">Rs {p.price.toLocaleString()}</p>
                                 </div>
                               </button>
                             ))}
                       </div>
                    </div>

                    {/* COLUMN 2: BILL LIST / CART */}
                    <div className={`flex-[1.1] flex flex-col h-full bg-white border-r border-slate-100 shadow-[inset_-1px_0_0_0_rgba(0,0,0,0.02)] overflow-hidden ${posMobileTab !== 'cart' ? 'hidden lg:flex' : ''}`}>
                       <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                          <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                             <ShoppingCart size={14} className="text-emerald-500" /> Current Bill
                          </h4>
                          <span className="bg-emerald-100 text-emerald-600 px-2 py-0.5 rounded-full text-[9px] font-black tracking-widest uppercase">
                             {posCart.reduce((sum, i) => sum + i.quantity, 0)} Items
                          </span>
                       </div>

                       <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2.5 custom-scrollbar bg-slate-50/20">
                          {posCart.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-slate-200 gap-4 opacity-50 py-20">
                               <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center border border-slate-100">
                                  <ShoppingCart size={28} strokeWidth={1.5} />
                               </div>
                               <p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400">Cart is Empty</p>
                            </div>
                          ) : (
                            posCart.map(item => (
                              <div key={item.id} className="flex items-center gap-3 p-2 bg-white rounded-xl border border-slate-100 group shadow-sm hover:border-emerald-200 transition-colors">
                                 <div className="w-9 h-9 bg-slate-50 rounded-lg overflow-hidden shrink-0 border border-slate-100">
                                   <img src={item.imageUrl} className="w-full h-full object-cover" alt="" referrerPolicy="no-referrer" />
                                 </div>
                                 <div className="flex-1 min-w-0">
                                   <p className="text-[10.5px] font-bold text-slate-800 truncate mb-1 leading-tight">{item.name}</p>
                                   <div className="flex items-center gap-2">
                                      <div className="flex items-center bg-slate-50 rounded-lg border border-slate-100 h-6 overflow-hidden">
                                        <button onClick={() => setPosCart(prev => prev.map(i => i.id === item.id ? { ...i, quantity: Math.max(1, i.quantity - 1) } : i))} className="px-1.5 h-full hover:bg-slate-200 text-slate-400 text-sm">-</button>
                                        <span className="px-1.5 text-[9.5px] font-black text-slate-700 min-w-[18px] text-center">{item.quantity}</span>
                                        <button onClick={() => setPosCart(prev => prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i))} className="px-1.5 h-full hover:bg-slate-200 text-slate-400 text-sm">+</button>
                                      </div>
                                      <span className="text-[8.5px] font-black text-slate-400 uppercase">@ {item.price.toLocaleString()}</span>
                                   </div>
                                 </div>
                                 <div className="text-right flex flex-col items-end gap-1.5">
                                   <p className="text-[10px] font-black text-slate-900 leading-none">Rs {(item.price * item.quantity).toLocaleString()}</p>
                                   <button onClick={() => setPosCart(prev => prev.filter(i => i.id !== item.id))} className="text-slate-300 hover:text-red-500 transition-colors p-0.5">
                                     <X size={12} />
                                   </button>
                                 </div>
                              </div>
                            ))
                          )}
                       </div>

                       <div className="p-5 space-y-3 bg-white border-t border-slate-100">
                          <div className="flex items-center justify-between text-slate-400 text-[10px] font-bold uppercase tracking-widest">
                             <span>Sub-Total</span>
                             <span className="text-slate-800">Rs {posCart.reduce((sum, item) => sum + (item.price * item.quantity), 0).toLocaleString()}</span>
                          </div>
                          <div className="flex items-center justify-between">
                             <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                <Tag size={12} className="text-red-400" /> Discount
                             </span>
                             <div className="flex items-center gap-2">
                                <span className="text-[10px] font-black text-red-500 uppercase">- Rs</span>
                                <input 
                                  type="number"
                                  value={posDiscount || ''}
                                  onChange={(e) => setPosDiscount(Number(e.target.value))}
                                  placeholder="0"
                                  className="w-20 bg-slate-50 border border-slate-100 rounded-lg px-2 py-1 text-right text-[11px] font-black text-red-600 outline-none focus:ring-1 ring-red-500 focus:bg-white"
                                />
                             </div>
                          </div>
                          <div className="bg-slate-900 rounded-2xl p-4 text-white relative overflow-hidden group shadow-xl shadow-slate-200 mt-2">
                             <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/20 to-transparent opacity-50"></div>
                             <div className="relative flex justify-between items-end">
                                <div>
                                   <span className="text-[8px] font-black uppercase tracking-widest block opacity-50 mb-0.5">Total Payable</span>
                                   <p className="text-2xl font-black tracking-tighter leading-none">Rs {(Math.max(0, posCart.reduce((sum, item) => sum + (item.price * item.quantity), 0) - (posDiscount || 0))).toLocaleString()}</p>
                                </div>
                                <div className="h-10 w-10 rounded-full border border-white/20 flex items-center justify-center backdrop-blur-sm">
                                   <ShoppingCart size={18} />
                                </div>
                             </div>
                          </div>
                       </div>
                    </div>

                    {/* COLUMN 3: CUSTOMER & PAYMENT */}
                    <div className={`flex-1 flex flex-col h-full bg-slate-50/50 overflow-hidden relative ${posMobileTab !== 'checkout' ? 'hidden lg:flex' : ''}`}>
                       <div className="flex-1 overflow-y-auto custom-scrollbar p-4 lg:p-6 space-y-6">
                          <section className="space-y-4">
                             <div className="flex items-center justify-between">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Payment & Customer</label>
                                <div className="flex bg-white p-0.5 rounded-lg border border-slate-200 shadow-sm">
                                   <button onClick={() => setPosPaymentMode('paid')} className={`px-4 py-1.5 text-[8px] font-black uppercase rounded-md transition-all ${posPaymentMode === 'paid' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-200' : 'text-slate-400'}`}>Direct Sale</button>
                                   <button onClick={() => setPosPaymentMode('credit')} className={`px-4 py-1.5 text-[8px] font-black uppercase rounded-md transition-all ${posPaymentMode === 'credit' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-200' : 'text-slate-400'}`}>Accounts Cr.</button>
                                </div>
                             </div>

                             {posPaymentMode === 'credit' ? (
                               <div className="space-y-3">
                                   <select 
                                     value={posSelectedPartyId}
                                     onChange={(e) => setPosSelectedPartyId(e.target.value)}
                                     className="w-full px-4 py-4 bg-white border-2 border-slate-200 rounded-xl outline-none focus:ring-4 ring-emerald-500/10 focus:border-emerald-500 transition-all font-black text-slate-900 text-xs shadow-md cursor-pointer"
                                   >
                                     <option value="">Search Ledger / Party Account...</option>
                                     {parties.map(p => (
                                       <option key={p.id} value={p.id}>{p.name.toUpperCase()} (Rs {p.balance})</option>
                                     ))}
                                   </select>
                                  {posSelectedPartyId && (
                                     <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl animate-in fade-in slide-in-from-top-1 flex items-center justify-between">
                                        <div>
                                           <p className="text-[11px] font-black text-slate-800">{parties.find(p => p.id === posSelectedPartyId)?.name}</p>
                                           <p className="text-[9px] text-slate-500 font-bold">{parties.find(p => p.id === posSelectedPartyId)?.phone}</p>
                                        </div>
                                        <User size={14} className="text-emerald-400" />
                                     </div>
                                  )}
                               </div>
                             ) : (
                               <div className="grid grid-cols-1 gap-3">
                                  <div className="relative">
                                     <User className="absolute left-3 top-[11px] text-slate-300" size={14} />
                                     <input type="text" placeholder="Customer Name" value={posCustomerName} onChange={(e) => setPosCustomerName(e.target.value)} className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:border-emerald-500 transition-all font-bold text-slate-700 text-xs shadow-sm" />
                                  </div>
                                  <div className="relative">
                                     <Phone className="absolute left-3 top-[11px] text-slate-300" size={14} />
                                     <input type="text" placeholder="Customer Phone" value={posCustomerPhone} onChange={(e) => setPosCustomerPhone(e.target.value)} className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:border-emerald-500 transition-all font-bold text-slate-700 text-xs shadow-sm" />
                                  </div>
                               </div>
                             )}
                          </section>

                          {posPaymentMode === 'paid' && (
                             <section className="space-y-3">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Payment Received Thru</label>
                                <div className="grid grid-cols-2 gap-2">
                                   {paymentMethods.map((pm) => (
                                      <button key={pm.id} type="button" onClick={() => setPosPaymentMethodId(pm.id)} className={`flex items-center gap-2.5 p-2 rounded-xl border transition-all ${posPaymentMethodId === pm.id ? 'bg-emerald-50 border-emerald-500 ring-4 ring-emerald-500/10' : 'bg-white border-slate-200 hover:border-emerald-200'}`}>
                                         <div className="w-8 h-8 rounded-lg bg-white shrink-0 border border-slate-100 flex items-center justify-center p-1">
                                            <img 
                                              src={getPaymentLogo(pm.type)} 
                                              alt={pm.name} 
                                              className="w-full h-full object-contain" 
                                              referrerPolicy="no-referrer"
                                              onError={(e) => { (e.target as HTMLImageElement).src = 'https://cdn-icons-png.flaticon.com/512/10144/10144577.png'; }}
                                            />
                                         </div>
                                         <div className="text-left overflow-hidden">
                                            <p className="text-[9px] font-black text-slate-800 truncate leading-tight uppercase tracking-tighter">{pm.name}</p>
                                            <p className="text-[7.5px] font-black text-slate-400 truncate uppercase mt-0.5">{pm.type}</p>
                                         </div>
                                      </button>
                                   ))}
                                   <button type="button" onClick={() => setPosPaymentMethodId('cash')} className={`flex items-center gap-2.5 p-2 rounded-xl border transition-all ${posPaymentMethodId === 'cash' ? 'bg-emerald-50 border-emerald-500 ring-4 ring-emerald-500/10' : 'bg-white border-slate-200 hover:border-emerald-200'}`}>
                                      <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0 border border-emerald-100 shadow-inner">
                                         <ShoppingCart size={14} className="text-emerald-500" />
                                      </div>
                                      <div className="text-left overflow-hidden">
                                         <p className="text-[9px] font-black text-slate-800 truncate leading-tight uppercase tracking-tighter">Physical Cash</p>
                                         <p className="text-[7.5px] font-black text-slate-400 truncate uppercase mt-0.5">In-Hand</p>
                                      </div>
                                   </button>
                                </div>
                             </section>
                          )}

                          <section className="space-y-2">
                             <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Internal Note / Delivery Address</label>
                             <textarea 
                               placeholder="Add shipping details or internal remarks..."
                               value={posRemarks}
                               onChange={(e) => setPosRemarks(e.target.value)}
                               className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl outline-none focus:border-emerald-500 transition-all font-medium text-slate-600 text-[11px] h-20 resize-none shadow-inner"
                             />
                          </section>
                       </div>

                       {/* BOTTOM ACTION BAR */}
                       <div className="p-4 lg:p-6 bg-white border-t border-slate-100 flex flex-col gap-3 shadow-[0_-15px_30px_-5px_rgba(0,0,0,0.03)]">
                          {/* Mobile Total Summary */}
                          <div className="lg:hidden flex items-center justify-between px-2 mb-1">
                             <div className="flex flex-col">
                                <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Total Payable</span>
                                <span className="text-lg font-black text-slate-900 tracking-tighter leading-none">
                                   Rs {(Math.max(0, posCart.reduce((sum, item) => sum + (item.price * item.quantity), 0) - (posDiscount || 0))).toLocaleString()}
                                </span>
                             </div>
                             <div className="text-right">
                                <span className="text-[8px] font-black text-emerald-500 uppercase tracking-widest leading-none block mb-1">Discount Applied</span>
                                <span className="text-xs font-black text-red-500">-Rs {(posDiscount || 0).toLocaleString()}</span>
                             </div>
                          </div>

                          <button 
                            disabled={posCart.length === 0 || (posPaymentMode === 'credit' && !posSelectedPartyId) || isProcessingSale}
                            onClick={async () => {
                              if (posPaymentMode === 'credit' && !posSelectedPartyId) {
                                alert('Please select a party/account for credit sale');
                                return;
                              }
                              
                              const subtotal = posCart.reduce((sum, i) => sum + (i.price * i.quantity), 0);
                              const total = Math.max(0, subtotal - (posDiscount || 0));
                              
                              let finalInvNum = posInvoiceNumber;
                              const year = new Date(posDate).getFullYear();
                              const count = (initialOrders || []).filter(o => o.invoiceNumber?.startsWith(`INV-${year}`)).length;
                              if (!finalInvNum || (initialOrders || []).some(o => o.invoiceNumber === finalInvNum)) {
                                finalInvNum = `INV-${year}${(count + 1).toString().padStart(4, '0')}`;
                              }

                              const party = parties.find(p => p.id === posSelectedPartyId);
                              const posOrder: Order = {
                                id: '', 
                                invoiceNumber: finalInvNum,
                                customerName: posPaymentMode === 'credit' && party ? party.name : posCustomerName,
                                customerPhone: posPaymentMode === 'credit' && party ? party.phone : posCustomerPhone,
                                customerAddress: posPaymentMode === 'credit' && party ? party.address : posCustomerAddress,
                                items: posCart,
                                totalAmount: total,
                                deliveryCharges: 0,
                                discount: posDiscount || 0,
                                status: 'delivered',
                                timestamp: new Date(posDate).getTime() || Date.now(),
                                orderDate: posDate,
                                paymentMode: posPaymentMode,
                                partyId: posSelectedPartyId || '',
                                remarks: posRemarks || ''
                              };

                              setIsProcessingSale(true);
                              try {
                                // 1. Save Order
                                const ordersRef = collection(db, 'orders');
                                const newOrderDoc = doc(ordersRef);
                                const finalOrder = { 
                                  ...posOrder, 
                                  id: newOrderDoc.id,
                                  createdBy: authorizedId || 'Admin',
                                  paymentMethodId: posPaymentMethodId
                                };
                                
                                try {
                                  await setDoc(newOrderDoc, finalOrder);
                                } catch (orderErr) {
                                  throw new Error("ORDER_SAVE_FAILED: " + handleFirestoreError(orderErr, 'create', 'orders'));
                                }
                                
                                // 2. Update Stock
                                try {
                                  for (const item of posCart) {
                                    const prDoc = doc(db, 'products', item.id);
                                    const pSnap = await getDoc(prDoc);
                                    if (pSnap.exists()) {
                                      const oldSt = pSnap.data().stock || 0;
                                      await updateDoc(prDoc, { stock: Math.max(0, oldSt - item.quantity) });
                                    }
                                  }
                                } catch (stockErr) {
                                  console.error("Stock update failed, but order was saved:", stockErr);
                                  // We don't throw here to allow the bill to be shown, but we should alert
                                  alert("Warning: Order saved, but stock levels could not be updated due to permission issues.");
                                }

                                // 3. Ledger & Party Balance
                                try {
                                  if (posPaymentMode === 'credit' && posSelectedPartyId && party) {
                                    const pRef = doc(db, 'parties', posSelectedPartyId);
                                    const nb = (party.balance || 0) + total;
                                    await updateDoc(pRef, { balance: nb });
                                    await addDoc(collection(db, 'ledger'), {
                                      partyId: posSelectedPartyId,
                                      orderId: newOrderDoc.id,
                                      date: finalOrder.timestamp,
                                      description: `Sale: ${finalOrder.invoiceNumber}`,
                                      amount: total,
                                      balanceAfter: nb,
                                      type: 'sale'
                                    });
                                  }
                                } catch (ledgerErr) {
                                  console.error("Ledger update failed:", ledgerErr);
                                  alert("Warning: Order saved, but ledger/party balance could not be updated.");
                                }

                                setPosSavedOrder(finalOrder);
                                try { generateBillPDF(finalOrder, 'print'); } catch(err) {}
                              } catch (e: any) {
                                let errorMsg = String(e);
                                if (errorMsg.includes('permission-denied')) {
                                  errorMsg = "Access Denied: Your browser session is not recognized by the database as an Admin. Please Log Out and Log In again to refresh your session.";
                                }
                                alert('Sale failed: ' + errorMsg);
                              } finally {
                                setIsProcessingSale(false);
                              }
                            }}
                            className="w-full bg-emerald-600 text-white py-4 rounded-full font-black uppercase tracking-[0.2em] hover:bg-emerald-500 transition-all shadow-2xl shadow-emerald-100 flex items-center justify-center gap-3 active:scale-95 disabled:opacity-40 disabled:grayscale group"
                          >
                             {isProcessingSale ? (
                               <div className="w-5 h-5 border-3 border-white/30 border-t-white rounded-full animate-spin"></div>
                             ) : (
                               <>
                                 <Check size={20} className="stroke-[3]" /> 
                                 <span className="text-xs">Complete Transaction</span>
                               </>
                             )}
                          </button>
                          <p className="text-[8px] text-center text-slate-400 font-bold uppercase tracking-[0.3em] opacity-50">Terminal #01 | INV-{posInvoiceNumber}</p>
                       </div>
                    </div>
                  </>
                )}
              </div>
           </motion.div>
        </div>
      )}
   </AnimatePresence>
 </div>
   );
};

// --- Helpers ---

const BulkUpdateRow: React.FC<{ 
  product: Product, 
  showCategory?: boolean,
  isAuthorized: boolean,
  authorizedId: string | null,
  authorizedRole: string | null
}> = ({ product, showCategory, isAuthorized, authorizedId, authorizedRole }) => {
  const [price, setPrice] = useState(product.price);
  const [stock, setStock] = useState(product.stock || 0);
  const [delivery, setDelivery] = useState(product.deliveryCharges || 0);
  const [isAvailable, setIsAvailable] = useState(product.isDeliveryAvailable !== false);
  const [image, setImage] = useState(product.imageUrl || '');
  const [isSaving, setIsSaving] = useState(false);

  // Update local state if product changes from outside
  useEffect(() => {
    setPrice(product.price);
    setStock(product.stock || 0);
    setDelivery(product.deliveryCharges || 0);
    setIsAvailable(product.isDeliveryAvailable !== false);
    setImage(product.imageUrl || '');
  }, [product.price, product.stock, product.deliveryCharges, product.isDeliveryAvailable, product.imageUrl]);

  const handleUpdate = async () => {
    if (price < 0 || stock < 0 || delivery < 0) {
      alert('Values cannot be negative');
      return;
    }
    setIsSaving(true);
    try {
      // Ensure session sync before write
      if (auth.currentUser && isAuthorized && authorizedId && authorizedRole) {
        await setDoc(doc(db, 'users', auth.currentUser.uid), {
          uid: auth.currentUser.uid,
          email: authorizedId.includes('@') ? authorizedId : `${authorizedId}@admin.portal`,
          role: authorizedRole,
          lastActive: Date.now()
        }, { merge: true });
        await new Promise(resolve => setTimeout(resolve, 500)); // Increased wait for sync
      }
      
      const updateData = cleanFirestoreData({ 
        price, 
        stock, 
        deliveryCharges: delivery,
        isDeliveryAvailable: isAvailable,
        imageUrl: image
      });

      await updateDoc(doc(db, 'products', product.id), updateData);
      alert(`${product.name} updated!`);
    } catch (err) {
      console.error(err);
      alert(`FAILED TO UPDATE PRODUCT:\n${handleFirestoreError(err, 'update', `products/${product.id}`)}`);
    } finally {
      setIsSaving(false);
    }
  };

  const hasChanges = price !== product.price || stock !== (product.stock || 0) || delivery !== (product.deliveryCharges || 0) || isAvailable !== (product.isDeliveryAvailable !== false) || image !== (product.imageUrl || '');

  return (
    <tr className="hover:bg-slate-50 transition-colors">
      <td className="px-6 py-4">
        <div className="flex flex-col gap-1">
          <span className="font-bold text-slate-800 uppercase text-[10px]">{product.name}</span>
          <input 
            type="text"
            value={image}
            onChange={(e) => setImage(e.target.value)}
            placeholder="Image URL"
            className="w-full text-[9px] px-2 py-1 bg-slate-50 border border-slate-100 rounded focus:bg-white outline-none"
          />
        </div>
      </td>
      {showCategory && <td className="px-6 py-4 text-slate-500 text-xs">{product.category}</td>}
      <td className="px-6 py-4">
        <div className="flex items-center gap-2">
          <span className="text-slate-400 text-xs">Rs.</span>
          <input 
            type="number" 
            value={price} 
            onChange={(e) => setPrice(parseFloat(e.target.value) || 0)}
            className="w-32 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-sm font-bold text-emerald-600"
          />
        </div>
      </td>
      <td className="px-6 py-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className="text-slate-400 text-xs">Rs.</span>
            <input 
              type="number" 
              value={delivery} 
              onChange={(e) => setDelivery(parseFloat(e.target.value) || 0)}
              className={`w-24 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all text-sm font-bold ${delivery === 0 ? 'text-emerald-600 bg-emerald-50 border-emerald-100' : 'text-orange-600'}`}
            />
            {delivery === 0 && <span className="text-[9px] font-bold text-emerald-600 uppercase">Free</span>}
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={isAvailable} onChange={(e) => setIsAvailable(e.target.checked)} className="w-3 h-3 rounded" />
            <span className="text-[9px] font-bold uppercase text-slate-400 tracking-tighter">Deliverable</span>
          </label>
        </div>
      </td>
      <td className="px-6 py-4">
        <input 
          type="number" 
          value={stock} 
          onChange={(e) => setStock(parseInt(e.target.value) || 0)}
          className={`w-24 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-sm font-bold ${stock > 0 ? 'text-slate-700' : 'text-red-500'}`}
        />
      </td>
      <td className="px-6 py-4">
        <button 
          onClick={handleUpdate}
          disabled={isSaving || !hasChanges}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            hasChanges 
              ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-lg shadow-emerald-100' 
              : 'bg-slate-100 text-slate-400 cursor-not-allowed'
          }`}
        >
          {isSaving ? '...' : <><Save size={14} /> Save</>}
        </button>
      </td>
    </tr>
  );
};

const generatePDF = (products: Product[]) => {
  const doc = new jsPDF();
  
  // Header
  doc.setFontSize(22);
  doc.setTextColor(5, 150, 105); // Emerald 600
  doc.text('Tayoor Al-Jannah Traders', 105, 20, { align: 'center' });
  
  doc.setFontSize(12);
  doc.setTextColor(100);
  doc.text('Product Price List - April 2026', 105, 30, { align: 'center' });
  
  // Table
  const tableData = products.map(p => [
    p.name,
    p.category,
    `Rs. ${(p.price || 0).toLocaleString()}`,
    `Rs. ${(p.deliveryCharges || 0).toLocaleString()}`,
    p.stock ? `${p.stock} In Stock` : 'Out of Stock'
  ]);
  
  (doc as any).autoTable({
    startY: 40,
    head: [['Product Name', 'Category', 'Price', 'Delivery', 'Stock']],
    body: tableData,
    theme: 'grid',
    headStyles: { fillColor: [5, 150, 105], textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 10, cellPadding: 5 },
    columnStyles: {
      0: { cellWidth: 70 },
      1: { cellWidth: 30 },
      2: { cellWidth: 30 },
      3: { cellWidth: 30 },
      4: { cellWidth: 30 }
    }
  });
  
  // Footer
  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`Tayoor Al-Jannah Traders | WhatsApp: ${WHATSAPP_NUMBER}`, 105, 285, { align: 'center' });
  }
  
  doc.save('Tayoor_Al_Jannah_Price_List.pdf');
};

// --- Invoice Generation ---
const generateBillPDF = (order: Order, action: 'print' | 'download' = 'print', paymentMethodName?: string) => {
  if (!order) return;
  
  try {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    
    if (typeof autoTable !== 'function') {
      throw new Error("PDF Library Error: Table plugin not correctly initialized. Please reload the app.");
    }

    // Header - Professional Dark Theme
    doc.setFillColor(15, 23, 42); // Slate 900
    doc.rect(0, 0, pageWidth, 45, 'F');
    
    doc.setTextColor(215, 175, 100); // Elegant Gold
    doc.setFontSize(26);
    doc.setFont('helvetica', 'bold');
    doc.text('Tayoor Al-Jannah Traders', 15, 20);
    
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'italic');
    doc.text('Aitmaad Aur Mayaar Ka Markaz', 15, 26);
    
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text('Quality Sound Solutions & Premium Mobile Accessories', 15, 32);
    doc.text(`WhatsApp/Phone: 03350666338  |  Email: skui.bukhari@gmail.com`, 15, 38);
    
    doc.setTextColor(255);
    doc.setFontSize(20);
    doc.text('INVOICE', pageWidth - 15, 25, { align: 'right' });
    doc.setFontSize(10);
    doc.text(`#${order.invoiceNumber || order.id.slice(-6)}`, pageWidth - 15, 32, { align: 'right' });

    // DATE and METHOD in a sub-header bar
    doc.setFillColor(248, 250, 252);
    doc.rect(15, 50, pageWidth - 30, 8, 'F');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(`DATE: ${new Date(order.timestamp).toLocaleDateString()}`, 20, 55.5);
    const payMode = (order.paymentMode || 'paid').toUpperCase();
    doc.text(`METHOD: ${paymentMethodName ? `${payMode} (${paymentMethodName})` : payMode}`, 70, 55.5);
    
    // Moved CREATED BY to bottom side
    if (order.paymentMode === 'credit') {
      doc.setTextColor(220, 38, 38);
      doc.setFont('helvetica', 'bold');
      doc.text('CREDIT ACCOUNT SALE', pageWidth - 15, 55.5, { align: 'right' });
      doc.setTextColor(30, 41, 59);
    }

    // Customer Identity Section
    doc.setDrawColor(241, 245, 249);
    doc.setFillColor(248, 250, 252); 
    doc.roundedRect(15, 62, pageWidth - 30, 32, 2, 2, 'FD');
    
    doc.setFontSize(9);
    doc.setTextColor(148, 163, 184); // Slate 400
    doc.setFont('helvetica', 'bold');
    doc.text('BILL TO:', 22, 70);
    
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(12);
    doc.text(order.customerName || 'Walk-in Customer', 22, 77);
    
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`Phone: ${order.customerPhone || 'N/A'}`, 22, 83);
    doc.text(`Address: ${order.customerAddress || 'N/A'}`, 22, 88, { maxWidth: pageWidth - 45 });

    // Table Construction with Defensive Formatting
    const tableRows = (order.items || []).filter(i => i && i.name).map(item => {
      const price = Number(item.price) || 0;
      const quantity = Number(item.quantity) || 0;
      const total = price * quantity;
      return [
        { content: item.name || 'Product', styles: { fontStyle: 'bold' } },
        { content: `Rs. ${price.toLocaleString()}`, styles: { halign: 'center' } },
        { content: quantity.toString(), styles: { halign: 'center' } },
        { content: `Rs. ${total.toLocaleString()}`, styles: { halign: 'right' } }
      ];
    });

    if (tableRows.length === 0) {
      throw new Error("The selected order has no items to display.");
    }

    autoTable(doc, {
      startY: 100,
      head: [['Product Description', 'Unit Price', 'Qty', 'Total']],
      body: tableRows as any,
      theme: 'grid',
      headStyles: { 
        fillColor: [15, 23, 42], 
        textColor: 255, 
        halign: 'center',
        fontSize: 10
      },
      styles: { 
        fontSize: 9, 
        cellPadding: 4, 
        textColor: [51, 65, 85] 
      },
      columnStyles: {
        0: { cellWidth: 'auto' },
        1: { cellWidth: 35 },
        2: { cellWidth: 20 },
        3: { cellWidth: 35 }
      }
    });

    const finalY = (doc as any).lastAutoTable?.finalY || 135;
    const statsX = pageWidth - 15;
    
    // Financial Summary
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text('Subtotal:', statsX - 70, finalY + 15);
    const orderSubtotal = (order.items || []).reduce((s, i) => s + (Number(i.price || 0) * Number(i.quantity || 0)), 0);
    doc.text(`Rs. ${orderSubtotal.toLocaleString()}`, statsX, finalY + 15, { align: 'right' });

    if (Number(order.discount) > 0) {
      doc.setTextColor(220, 38, 38);
      doc.text('Discount:', statsX - 70, finalY + 22);
      doc.text(`- Rs. ${Number(order.discount).toLocaleString()}`, statsX, finalY + 22, { align: 'right' });
    }

    doc.setDrawColor(226, 232, 240);
    doc.line(statsX - 70, finalY + 26, statsX, finalY + 26);
    
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('BALANCE DUE:', statsX - 70, finalY + 36);
    doc.text(`Rs. ${(Number(order.totalAmount) || 0).toLocaleString()}`, statsX, finalY + 36, { align: 'right' });

    // Post-Generation Output
    const footerY = doc.internal.pageSize.getHeight() - 15;
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text('Thanks for purchasing with Tayoor Al Jannah Traders', pageWidth / 2, footerY, { align: 'center' });
    
    // Admin signature/name on bottom right side
    doc.setFontSize(7);
    doc.text(`Billed by: ${(order.createdBy || 'Admin').toUpperCase()}`, pageWidth - 15, footerY, { align: 'right' });
    doc.text(`Printed: ${new Date().toLocaleString()}`, pageWidth - 15, footerY + 4, { align: 'right' });

    const fileName = `TAYOOR_${order.invoiceNumber || order.id.slice(-6)}.pdf`;
    
    if (action === 'print') {
      doc.autoPrint();
      const blob = doc.output('bloburl');
      window.open(blob, '_blank');
    } else {
      doc.save(fileName);
    }
  } catch (err: any) {
    console.error("PDF Fail:", err);
    alert(`PRINT ERROR: ${err.message || 'Operation failed'}.\nPlease verify product prices and try again.`);
  }
};

export default App;
