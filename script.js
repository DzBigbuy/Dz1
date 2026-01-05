document.addEventListener('DOMContentLoaded', () => {
    // Your web app's Firebase configuration
    const firebaseConfig = {
        apiKey: "AIzaSyBR4q9dem2cVUY-r7bSwzsLQV4M2LNi4zQ",
        authDomain: "studio-7316459997-f5ae3.firebaseapp.com",
        projectId: "studio-7316459997-f5ae3",
        storageBucket: "studio-7316459997-f5ae3.appspot.com",
        messagingSenderId: "647609073070",
        appId: "1:647609073070:web:d17c6eee6a15eb42a45c3f"
    };

    // Initialize Firebase
    if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
    }
    const db = firebase.firestore();
    const auth = firebase.auth();

    // --- DOM Elements ---
    const authContainer = document.getElementById('auth-container');
    const postAdCtaContainer = document.getElementById('post-ad-cta-container');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const postAdForm = document.getElementById('post-ad-form');
    const errorMessageDiv = document.getElementById('error-message');


    // Helper function to get user profile
    async function getUserProfile(userId) {
        if (!userId) return null;
        try {
            // Path corrected to match Firestore structure
            const userProfileRef = db.collection('users').doc(userId).collection('profile').doc(userId);
            const doc = await userProfileRef.get();
            return doc.exists ? doc.data() : null;
        } catch (error) {
            console.error("Error fetching user profile:", error);
            return null;
        }
    }


    // --- Firebase Auth State Management ---
    auth.onAuthStateChanged(async user => {
        // This is the single source of truth for auth state.
        
        if (user) {
            // --- USER IS SIGNED IN ---
            const userProfile = await getUserProfile(user.uid);
            
            if (authContainer) {
                 if (userProfile) {
                    authContainer.innerHTML = `
                        <div class="user-info">
                            <span class="user-name-display">مرحباً<br>${userProfile.firstName}</span>
                            <a href="account.html" class="nav-link">حسابي</a>
                            <button id="logout-btn" class="logout-btn">خروج</button>
                        </div>
                    `;
                    document.getElementById('logout-btn').addEventListener('click', () => {
                        auth.signOut();
                    });
                } else {
                     // Fallback if profile is not found
                     authContainer.innerHTML = `
                        <div class="user-info">
                             <a href="account.html" class="nav-link">حسابي</a>
                             <button id="logout-btn" class="logout-btn">خروج</button>
                        </div>
                     `;
                     document.getElementById('logout-btn').addEventListener('click', () => {
                        auth.signOut();
                    });
                }
            }

            if(postAdCtaContainer) {
                postAdCtaContainer.innerHTML = `<a href="post-ad.html" class="post-ad-btn">أضف إعلانًا جديدًا</a>`;
            }

            // If we are on the account page, populate it now that we know the user is authenticated.
            if (document.body.id === 'account-page-body') {
                populateAccountPage();
            }

        } else {
            // --- USER IS SIGNED OUT ---
            if (authContainer) {
                authContainer.innerHTML = '<a href="login.html" class="login-btn">تسجيل الدخول</a>';
            }
             if(postAdCtaContainer) {
                postAdCtaContainer.innerHTML = '';
            }
             // If on a protected page, redirect to login. This is our security guard.
             if (document.body.id === 'account-page-body' || window.location.pathname.endsWith('post-ad.html') || window.location.pathname.endsWith('payment.html')) {
                // Only redirect if there's no specific profile ID in the URL for the account page
                const urlParams = new URLSearchParams(window.location.search);
                const profileId = urlParams.get('id');
                if (document.body.id === 'account-page-body' && profileId) {
                    // It's ok to view other profiles when logged out
                } else {
                    window.location.href = 'login.html';
                }
            }
        }
    });

    // --- Ad Fetching and Rendering ---
    async function fetchAndRenderAds(userType, container) {
        if (!container) return; // Don't run if the container doesn't exist on the page

        try {
            const adsCollection = db.collection('ads').where('userType', '==', userType);
            const snapshot = await adsCollection.get();

            if (snapshot.empty) {
                container.innerHTML = '<p>لا توجد إعلانات متاحة حاليًا.</p>';
                return;
            }

            container.innerHTML = ''; // Clear skeleton loaders

            // Create a list of promises to fetch all user profiles
            const adsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            
            const profilePromises = adsData.map(ad => {
                if (ad.creatorName) {
                    return Promise.resolve(ad.creatorName); // Use existing name if available
                }
                if (ad.userProfileId) {
                    return getUserProfile(ad.userProfileId).then(profile => 
                        profile ? `${profile.firstName} ${profile.lastName}` : 'مستخدم'
                    );
                }
                return Promise.resolve('مستخدم');
            });
            
            // Wait for all profiles to be fetched
            const creatorNames = await Promise.all(profilePromises);

            // Now render the ad cards with the fetched names
            adsData.forEach((ad, index) => {
                ad.creatorName = creatorNames[index];
                const adCard = createAdCard(ad);
                container.appendChild(adCard);
            });

        } catch (error) {
            console.error(`Error fetching ${userType} ads: `, error);
            container.innerHTML = '<p>حدث خطأ أثناء تحميل الإعلانات.</p>';
        }
    }
    
    // --- Ad Details Page Logic ---
    async function populateAdDetailsPage() {
        const adDetailsContainer = document.getElementById('ad-details-container');
        if (!adDetailsContainer) return;

        const urlParams = new URLSearchParams(window.location.search);
        const adId = urlParams.get('id');

        if (!adId) {
            adDetailsContainer.innerHTML = '<p class="error-message">لم يتم العثور على الإعلان. يرجى التأكد من صحة الرابط.</p>';
            return;
        }

        try {
            const adRef = db.collection('ads').doc(adId);
            const doc = await adRef.get();

            if (doc.exists) {
                const ad = doc.data();
                 // If creatorName is missing, fetch it.
                if (!ad.creatorName && ad.userProfileId) {
                    const profile = await getUserProfile(ad.userProfileId);
                    ad.creatorName = profile ? `${profile.firstName} ${profile.lastName}` : 'مستخدم غير معروف';
                }

                document.title = `${ad.title} - DzBigbuy`; // Update page title

                adDetailsContainer.innerHTML = `
                    <div class="auth-card" style="max-width: 800px;">
                        <h1 class="auth-title">${ad.title}</h1>
                        <div class="ad-details-meta">
                            <span>الفئة: <strong class="ad-details-category">${ad.category}</strong></span>
                             <span>بواسطة: <a href="account.html?id=${ad.userProfileId}" class="ad-author-link">${ad.creatorName || 'مستخدم غير معروف'}</a></span>
                            <span>السعر: <strong class="ad-details-price">${ad.price} دج</strong></span>
                        </div>
                        <p class="ad-details-description">${ad.description}</p>
                        <a href="payment.html?id=${doc.id}" class="auth-button">تعامل مع المعلن</a>
                    </div>
                `;
            } else {
                adDetailsContainer.innerHTML = '<p class="error-message">لم يتم العثور على هذا الإعلان.</p>';
            }
        } catch (error) {
            console.error("Error fetching ad details: ", error);
            adDetailsContainer.innerHTML = '<p class="error-message">حدث خطأ أثناء تحميل تفاصيل الإعلان.</p>';
        }
    }


    function createAdCard(ad) {
        const cardLink = document.createElement('a');
        cardLink.href = `ad-details.html?id=${ad.id}`; 
        cardLink.className = 'ad-card';

        const header = document.createElement('div');
        header.className = 'ad-card-header';
        
        const headerTop = document.createElement('div');
        headerTop.className = 'ad-card-header-top';
        const title = document.createElement('h3');
        title.className = 'ad-card-title';
        title.textContent = ad.title;
        headerTop.appendChild(title);
        const badge = document.createElement('span');
        badge.className = `ad-card-badge ${ad.userType || 'trader'}`;
        badge.textContent = (ad.userType === 'trader') ? 'تاجر' : 'مسوق';
        headerTop.appendChild(badge);
        header.appendChild(headerTop);
        
        const meta = document.createElement('div');
        meta.className = 'ad-card-meta';
        const category = document.createElement('p');
        category.className = 'ad-card-category';
        category.textContent = ad.category;
        meta.appendChild(category);
        header.appendChild(meta);
        
        cardLink.appendChild(header);

        const content = document.createElement('div');
        content.className = 'ad-card-content';
        const description = document.createElement('p');
        description.className = 'ad-card-description';
        description.textContent = ad.description;
        content.appendChild(description);
        cardLink.appendChild(content);
        
        const footer = document.createElement('div');
        footer.className = 'ad-card-footer';
        const price = document.createElement('span');
        price.className = 'ad-card-price';
        price.textContent = `${ad.price} دج`;
        footer.appendChild(price);
        
        const detailsBtn = document.createElement('span'); // Changed from button to span
        detailsBtn.className = 'ad-card-details-btn';
        detailsBtn.textContent = 'عرض التفاصيل ←';
        footer.appendChild(detailsBtn);
        cardLink.appendChild(footer);

        const creatorInfo = document.createElement('a');
        creatorInfo.href = `account.html?id=${ad.userProfileId}`;
        creatorInfo.className = 'ad-card-creator';
        creatorInfo.textContent = `بواسطة: ${ad.creatorName || 'مستخدم'}`;
        creatorInfo.onclick = (e) => { 
            e.stopPropagation(); // Prevent card link from firing
            window.location.href = creatorInfo.href;
        };
        header.appendChild(creatorInfo); // Add creator info to header

        return cardLink;
    }

    // --- Form Handlers ---
    if (loginForm) {
        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const email = loginForm.email.value;
            const password = loginForm.password.value;

            auth.signInWithEmailAndPassword(email, password)
                .then(() => {
                    window.location.href = 'index.html'; // Redirect to homepage on success
                })
                .catch(error => {
                    console.error("Login Error:", error);
                    errorMessageDiv.textContent = 'فشل تسجيل الدخول. يرجى التحقق من البريد الإلكتروني وكلمة المرور.';
                });
        });
    }

    if (registerForm) {
        registerForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const firstName = registerForm.firstName.value;
            const lastName = registerForm.lastName.value;
            const email = registerForm.email.value;
            const password = registerForm.password.value;
            const userType = registerForm.userType.value;

            auth.createUserWithEmailAndPassword(email, password)
                .then(userCredential => {
                    // Create user profile in Firestore
                    const user = userCredential.user;
                    const userProfileRef = db.collection('users').doc(user.uid).collection('profile').doc(user.uid);
                    return userProfileRef.set({
                        id: user.uid,
                        userType: userType,
                        firstName: firstName,
                        lastName: lastName,
                        email: email,
                        phoneNumber: '',
                        registrationDate: new Date().toISOString(),
                    });
                })
                .then(() => {
                    window.location.href = 'index.html'; // Redirect to homepage on success
                })
                .catch(error => {
                    console.error("Registration Error:", error);
                    errorMessageDiv.textContent = 'فشل إنشاء الحساب. قد يكون البريد الإلكتروني مستخدماً بالفعل.';
                });
        });
    }

    if (postAdForm) {
        postAdForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const user = auth.currentUser;
            if (!user) {
                errorMessageDiv.textContent = 'يجب عليك تسجيل الدخول أولاً.';
                // Redirect to login after a short delay
                setTimeout(() => { window.location.href = 'login.html'; }, 2000);
                return;
            }

            // Fetch user profile to get their userType and name
            const userProfile = await getUserProfile(user.uid);
            if (!userProfile) {
                errorMessageDiv.textContent = 'لم يتم العثور على ملفك الشخصي.';
                return;
            }

            const adData = {
                title: postAdForm.title.value,
                description: postAdForm.description.value,
                category: postAdForm.category.value,
                price: parseFloat(postAdForm.price.value),
                imageURLs: [postAdForm.imageUrl.value || ''],
                userProfileId: user.uid,
                creatorName: `${userProfile.firstName} ${userProfile.lastName}`,
                userType: userProfile.userType, // Set userType from the user's profile
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
            };

            db.collection('ads').add(adData)
                .then((docRef) => {
                    // Redirect to the new ad's detail page
                    window.location.href = `ad-details.html?id=${docRef.id}`;
                })
                .catch(error => {
                    console.error("Error adding ad: ", error);
                    errorMessageDiv.textContent = 'فشل إضافة الإعلان. يرجى المحاولة مرة أخرى.';
                });
        });
    }

    // --- Account Page Logic ---
    async function populateAccountPage() {
        const currentUser = auth.currentUser;
        
        const urlParams = new URLSearchParams(window.location.search);
        const profileIdFromUrl = urlParams.get('id');
        
        let userIdToView;
        let viewingOwnProfile;
        
        if (profileIdFromUrl) {
            userIdToView = profileIdFromUrl;
            viewingOwnProfile = currentUser ? currentUser.uid === userIdToView : false;
        } else if (currentUser) {
            userIdToView = currentUser.uid;
            viewingOwnProfile = true;
        } else {
            // Not logged in and no profile ID in URL, handled by auth listener redirect
            return;
        }

        const profileToView = await getUserProfile(userIdToView);

        const profileContent = document.getElementById('profile-content');
        if (!profileContent) return;

        if (profileToView) {
            document.getElementById('profile-name').textContent = `${profileToView.firstName} ${profileToView.lastName}`;
            document.getElementById('profile-email').textContent = profileToView.email;
            document.getElementById('profile-usertype').textContent = profileToView.userType === 'trader' ? 'تاجر' : 'مسوق';
            document.getElementById('profile-since').textContent = new Date(profileToView.registrationDate).toLocaleDateString('ar-EG');
        } else {
            profileContent.innerHTML = '<p>لم يتم العثور على بيانات الملف الشخصي لهذا المستخدم.</p>';
            document.getElementById('user-ads-section').style.display = 'none';
            document.getElementById('user-ratings-section').style.display = 'none';
            return;
        }

        // Fetch user ads
        const adsContent = document.getElementById('user-ads-content');
        const adsQuery = db.collection('ads').where('userProfileId', '==', userIdToView);
        const adsSnapshot = await adsQuery.get();

        if (adsSnapshot.empty) {
            adsContent.innerHTML = `<p>${viewingOwnProfile ? 'لم تقم' : 'لم يقم هذا المستخدم'} بنشر أي إعلانات بعد.</p>`;
        } else {
            adsContent.innerHTML = ''; // Clear existing content
            adsSnapshot.forEach(adDoc => {
                const ad = adDoc.data();
                ad.id = adDoc.id;
                // Add creatorName if missing, for consistency
                ad.creatorName = `${profileToView.firstName} ${profileToView.lastName}`;
                const adCard = createAdCard(ad);
                adsContent.appendChild(adCard);
            });
        }
    }


     // --- Payment Page Logic ---
    async function populatePaymentPage() {
        const paymentContainer = document.getElementById('payment-page-container');
        if (!paymentContainer) return;

        const urlParams = new URLSearchParams(window.location.search);
        const adId = urlParams.get('id');

        if (!adId) {
            paymentContainer.innerHTML = '<p class="error-message">لم يتم العثور على الإعلان المطلوب.</p>';
            return;
        }

        try {
            const adRef = db.collection('ads').doc(adId);
            const doc = await adRef.get();

            if (doc.exists) {
                const ad = doc.data();
                document.getElementById('payment-ad-title').textContent = ad.title;
                document.getElementById('payment-amount').textContent = `${ad.price} دج`;
                
                // Handle form submission
                const paymentForm = document.getElementById('payment-form');
                paymentForm.addEventListener('submit', (e) => {
                    e.preventDefault();
                    const proofFile = document.getElementById('payment-proof').files[0];
                    if (!proofFile) {
                        document.getElementById('payment-error-message').textContent = 'يرجى تحميل ملف إثبات الدفع.';
                        return;
                    }
                    // Here you would typically upload the file to Firebase Storage
                    // and create a transaction record in Firestore.
                    // For this static version, we'll just show a success message.
                    
                    paymentContainer.innerHTML = `
                        <div class="success-message">
                            <h3>تم استلام طلبك بنجاح!</h3>
                            <p>لقد تم إرسال إثبات الدفع الخاص بك إلى الإدارة للمراجعة.</p>
                            <p>سيتم التواصل معك بعد تأكيد عملية الدفع.</p>
                            <a href="index.html" class="auth-button">العودة إلى الصفحة الرئيسية</a>
                        </div>
                    `;
                });

            } else {
                paymentContainer.innerHTML = '<p class="error-message">لم يتم العثور على هذا الإعلان.</p>';
            }
        } catch (error) {
            console.error("Error fetching ad for payment: ", error);
            paymentContainer.innerHTML = '<p class="error-message">حدث خطأ أثناء تحضير صفحة الدفع.</p>';
        }
    }


    // --- Initial Page Load Logic ---
    function initializePage() {
        const traderAdsContainer = document.getElementById('trader-ads-container');
        const marketerAdsContainer = document.getElementById('marketer-ads-container');

        // For trader ads page
        if (traderAdsContainer) {
            fetchAndRenderAds('trader', traderAdsContainer);
        }
        // For marketer ads page
        if (marketerAdsContainer) {
            fetchAndRenderAds('marketer', marketerAdsContainer);
        }
        // For ad details page
        if (document.body.id === 'ad-details-page-body') {
            populateAdDetailsPage();
        }
        // For payment page
        if (document.body.id === 'payment-page-body') {
            populatePaymentPage();
        }
         // For account page
        if (document.body.id === 'account-page-body') {
            // Auth listener will call populateAccountPage if needed
            // But we can call it here for non-logged-in users viewing a profile
             const urlParams = new URLSearchParams(window.location.search);
             const profileId = urlParams.get('id');
            if (!auth.currentUser || (auth.currentUser && auth.currentUser.uid !== profileId)) {
                populateAccountPage();
            }
        }
    }

    // --- PWA Service Worker Registration ---
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('/sw.js').then(registration => {
                console.log('SW registered: ', registration);
            }).catch(registrationError => {
                console.log('SW registration failed: ', registrationError);
            });
        });
    }


    initializePage();
});
