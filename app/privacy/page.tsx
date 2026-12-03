import type { Metadata } from 'next';

export const metadata: Metadata = {
    title: 'Privacy Policy | SausageMenu',
    description: 'Privacy Policy for SausageMenu - AI Menu Translator App',
};

export default function PrivacyPolicyPage() {
    return (
        <div className="min-h-screen bg-[#FDFBF7] py-12 px-6">
            <div className="max-w-3xl mx-auto">
                {/* Header */}
                <div className="text-center mb-12">
                    <div className="w-16 h-16 bg-orange-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
                        <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                        </svg>
                    </div>
                    <h1 className="text-3xl font-bold text-stone-800 mb-2">Privacy Policy</h1>
                    <p className="text-stone-500">Last updated: December 3, 2026</p>
                </div>

                {/* Content */}
                <div className="bg-white rounded-3xl shadow-lg p-8 space-y-8">

                    {/* Introduction */}
                    <section>
                        <h2 className="text-xl font-bold text-stone-800 mb-4 flex items-center gap-2">
                            <span className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center text-orange-600 text-sm font-bold">1</span>
                            Introduction
                        </h2>
                        <p className="text-stone-600 leading-relaxed">
                            SausageMenu (&quot;we&quot;, &quot;our&quot;, or &quot;us&quot;) is committed to protecting your privacy. This Privacy Policy explains how we collect, use, and safeguard your information when you use our mobile application.
                        </p>
                    </section>

                    {/* Information We Collect */}
                    <section>
                        <h2 className="text-xl font-bold text-stone-800 mb-4 flex items-center gap-2">
                            <span className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center text-orange-600 text-sm font-bold">2</span>
                            Information We Collect
                        </h2>
                        <div className="space-y-4">
                            <div className="bg-stone-50 rounded-xl p-4">
                                <h3 className="font-bold text-stone-700 mb-2">📧 Email Address</h3>
                                <p className="text-stone-600 text-sm">Used for account authentication, subscription management, and—only when you request it—verification of an earlier web purchase email. We never sell your email to third parties.</p>
                            </div>
                            <div className="bg-stone-50 rounded-xl p-4">
                                <h3 className="font-bold text-stone-700 mb-2">📍 Location Data (Optional)</h3>
                                <p className="text-stone-600 text-sm">Used with permission to show nearby menu locations and to save a restaurant location when you choose to share a menu. You may deny location access.</p>
                            </div>
                            <div className="bg-stone-50 rounded-xl p-4">
                                <h3 className="font-bold text-stone-700 mb-2">📷 Menu Photos</h3>
                                <p className="text-stone-600 text-sm">Photos are processed by Google Gemini AI for menu translation. A photo submitted only for translation is not added to your account library by that action. If you save or share a menu, the saved or shared content may include menu images and translations.</p>
                            </div>
                            <div className="bg-stone-50 rounded-xl p-4">
                                <h3 className="font-bold text-stone-700 mb-2">📊 Usage Statistics</h3>
                                <p className="text-stone-600 text-sm">Translation counts, request status, and token and cost estimates are associated with your account to enforce plan limits, prevent abuse, and operate the service.</p>
                            </div>
                        </div>
                    </section>

                    {/* How We Use Your Information */}
                    <section>
                        <h2 className="text-xl font-bold text-stone-800 mb-4 flex items-center gap-2">
                            <span className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center text-orange-600 text-sm font-bold">3</span>
                            How We Use Your Information
                        </h2>
                        <ul className="space-y-2 text-stone-600">
                            <li className="flex items-start gap-2">
                                <span className="text-orange-500 mt-1">•</span>
                                <span>To provide and maintain our service</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <span className="text-orange-500 mt-1">•</span>
                                <span>To manage your account and subscription</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <span className="text-orange-500 mt-1">•</span>
                                <span>To process menu translations using AI</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <span className="text-orange-500 mt-1">•</span>
                                <span>To improve user experience based on anonymous analytics</span>
                            </li>
                        </ul>
                    </section>

                    {/* Third-Party Services */}
                    <section>
                        <h2 className="text-xl font-bold text-stone-800 mb-4 flex items-center gap-2">
                            <span className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center text-orange-600 text-sm font-bold">4</span>
                            Third-Party Services
                        </h2>
                        <p className="text-stone-600 leading-relaxed mb-4">
                            We use the following third-party services:
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="border border-stone-200 rounded-xl p-4">
                                <h3 className="font-bold text-stone-700 mb-1">Google Gemini AI</h3>
                                <p className="text-stone-500 text-sm">Menu image analysis and translation</p>
                            </div>
                            <div className="border border-stone-200 rounded-xl p-4">
                                <h3 className="font-bold text-stone-700 mb-1">Apple App Store and Google Play</h3>
                                <p className="text-stone-500 text-sm">Subscription payment processing</p>
                            </div>
                            <div className="border border-stone-200 rounded-xl p-4">
                                <h3 className="font-bold text-stone-700 mb-1">Supabase and RevenueCat</h3>
                                <p className="text-stone-500 text-sm">Account data, usage records, and subscription entitlement synchronization</p>
                            </div>
                            <div className="border border-stone-200 rounded-xl p-4">
                                <h3 className="font-bold text-stone-700 mb-1">Resend</h3>
                                <p className="text-stone-500 text-sm">Delivery of one-time membership verification codes when requested</p>
                            </div>
                            <div className="border border-stone-200 rounded-xl p-4">
                                <h3 className="font-bold text-stone-700 mb-1">Exchange Rate API</h3>
                                <p className="text-stone-500 text-sm">Real-time currency conversion</p>
                            </div>
                        </div>
                    </section>

                    {/* Data Security */}
                    <section>
                        <h2 className="text-xl font-bold text-stone-800 mb-4 flex items-center gap-2">
                            <span className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center text-orange-600 text-sm font-bold">5</span>
                            Data Security
                        </h2>
                        <p className="text-stone-600 leading-relaxed">
                            We use HTTPS encryption, restricted server credentials, and secure database storage to protect account and service data. SausageMenu mobile subscriptions use a developer-managed AI service and do not require users to provide an AI API key.
                        </p>
                    </section>

                    {/* Data Retention */}
                    <section>
                        <h2 className="text-xl font-bold text-stone-800 mb-4 flex items-center gap-2">
                            <span className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center text-orange-600 text-sm font-bold">6</span>
                            Data Retention
                        </h2>
                        <p className="text-stone-600 leading-relaxed">
                            We retain account and usage information while your account is active. Saved cloud menus remain until removed or the associated account is deleted. Local menu and order history remains on your device until removed. Shared sessions expire according to the sharing feature. Store transaction records are retained by the billing provider. A pseudonymous subscription record may be retained to restore an active purchase.
                        </p>
                    </section>

                    {/* Your Rights */}
                    <section>
                        <h2 className="text-xl font-bold text-stone-800 mb-4 flex items-center gap-2">
                            <span className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center text-orange-600 text-sm font-bold">7</span>
                            Your Rights
                        </h2>
                        <p className="text-stone-600 leading-relaxed">
                            You may permanently delete your account directly in SausageMenu by opening Settings, selecting Delete Account, typing DELETE, and confirming. This removes your account, profile, AI usage records, and uploaded cloud menus. You can also <a className="font-semibold underline" href="/support#delete-account">request account deletion without the app</a> or <a className="font-semibold underline" href="/support#delete-data">request deletion of selected data without closing your account</a>. See the support page for steps and billing exceptions.
                        </p>
                    </section>

                    {/* Children&apos;s Privacy */}
                    <section>
                        <h2 className="text-xl font-bold text-stone-800 mb-4 flex items-center gap-2">
                            <span className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center text-orange-600 text-sm font-bold">8</span>
                            Children&apos;s Privacy
                        </h2>
                        <p className="text-stone-600 leading-relaxed">
                            Our service is not intended for children under 13. We do not knowingly collect personal information from children under 13.
                        </p>
                    </section>

                    {/* Contact Us */}
                    <section>
                        <h2 className="text-xl font-bold text-stone-800 mb-4 flex items-center gap-2">
                            <span className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center text-orange-600 text-sm font-bold">9</span>
                            Contact Us
                        </h2>
                        <p className="text-stone-600 leading-relaxed mb-4">
                            If you have any questions about this Privacy Policy, please contact us:
                        </p>
                        <div className="bg-orange-50 rounded-xl p-4 border border-orange-100">
                            <p className="text-stone-700 font-medium">📧 Email: bingyoan@gmail.com</p>
                            <p className="text-stone-700 font-medium mt-1"><a className="underline" href="/support">SausageMenu support / 客服支援</a></p>
                        </div>
                    </section>

                </div>

                {/* Back Button */}
                <div className="text-center mt-8">
                    <a
                        href="/"
                        className="inline-flex items-center gap-2 px-6 py-3 bg-white border-2 border-stone-200 rounded-xl text-stone-600 font-medium hover:border-orange-300 hover:text-orange-600 transition-all"
                    >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                        </svg>
                        Back to App
                    </a>
                </div>
            </div>
        </div>
    );
}
