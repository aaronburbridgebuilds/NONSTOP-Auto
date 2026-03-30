'use client';

export default function SettingsPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-500">Configure your organization and Voice AI</p>
      </div>

      <div className="grid gap-6 max-w-2xl">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Voice AI Configuration</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">AI Greeting</label>
              <textarea
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500"
                rows={3}
                defaultValue="Hi, thanks for calling! How can I help you today?"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Transfer Number</label>
              <input
                type="tel"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500"
                placeholder="+1 (555) 000-0000"
              />
              <p className="text-xs text-gray-500 mt-1">Calls will be transferred here when AI can&apos;t handle the request</p>
            </div>
            <button className="px-4 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700">
              Save Voice AI Settings
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Organization</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Business Name</label>
              <input
                type="text"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Industry</label>
              <select className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500">
                <option value="">Select your industry</option>
                <option value="HVAC">HVAC</option>
                <option value="ROOFING">Roofing</option>
                <option value="SOLAR">Solar</option>
                <option value="PLUMBING">Plumbing</option>
                <option value="ELECTRICAL">Electrical</option>
                <option value="FENCING">Fencing</option>
                <option value="GARAGE">Garage Doors</option>
                <option value="RESTORATION">Restoration</option>
              </select>
            </div>
            <button className="px-4 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700">
              Save Organization Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
