window.AppStateManager = {
  state: null,

  async initialize(ipc) {
    this.ipc = ipc;
    this.state = await ipc.invoke('get-app-state');
    this.applyPreferences();
    return this.state;
  },

  applyPreferences() {
    if (!this.state) return;
    const preferences = this.state.preferences || {};
    if (preferences.glassOpacity) window.FelipeApp.setGlassOpacity(preferences.glassOpacity);
    if (preferences.navPosition) window.FelipeApp.setNavPosition(preferences.navPosition);
    document.body.classList.toggle('compact-mode', Boolean(preferences.compactMode));
  },

  async savePreferences(preferences) {
    if (!this.ipc) return;
    this.state.preferences = await this.ipc.invoke('save-app-preferences', preferences);
  },

  async saveHardware(hardware) {
    if (!this.ipc) return;
    await this.ipc.invoke('save-hardware-state', hardware);
  },

  async recordOperation(module, action, success) {
    if (!this.ipc) return [];
    this.state.operationHistory = await this.ipc.invoke('record-operation', {
      id: Date.now().toString(),
      module,
      action,
      success,
      createdAt: new Date().toISOString()
    });
    return this.state.operationHistory;
  },

  async clearHistory() {
    if (!this.ipc) return [];
    this.state.operationHistory = await this.ipc.invoke('clear-operation-history');
    return this.state.operationHistory;
  }
};
