/**
 * Zalo SDK Bridge & Simulator
 */
export const zaloBridge = {
  isZaloEnvironment(): boolean {
    return typeof window !== 'undefined' && !!(window as any).ZmpSDK;
  },

  async authorize(): Promise<boolean> {
    if (this.isZaloEnvironment()) {
      try {
        const zmp = (window as any).ZmpSDK;
        await zmp.authorize({ scopes: ['scope.userInfo'] });
        return true;
      } catch (err) {
        console.warn('ZMP authorize error:', err);
        return false;
      }
    }
    return true; // Browser simulator auto-approves
  },

  async getUserInfo(): Promise<{ id: string; name: string; avatar: string }> {
    if (this.isZaloEnvironment()) {
      try {
        const zmp = (window as any).ZmpSDK;
        const res = await zmp.getUserInfo();
        return {
          id: res.userInfo?.id || 'zalo_user_demo',
          name: res.userInfo?.name || 'Chủ Hộ Kinh Doanh',
          avatar: res.userInfo?.avatar || 'https://picsum.photos/200'
        };
      } catch (err) {
        console.warn('ZMP getUserInfo error:', err);
      }
    }
    return {
      id: 'zalo_user_demo_01',
      name: 'Chủ Hộ Kinh Doanh (Demo)',
      avatar: 'https://picsum.photos/200'
    };
  },

  async getPhoneNumber(): Promise<string> {
    if (this.isZaloEnvironment()) {
      try {
        const zmp = (window as any).ZmpSDK;
        const res = await zmp.getPhoneNumber();
        return res.phoneNumber || '0987654321';
      } catch (err) {
        console.warn('ZMP getPhoneNumber error:', err);
      }
    }
    return '0987654321';
  },

  openChat(botUsername: string = 'AppHKD_Bot'): void {
    if (this.isZaloEnvironment()) {
      try {
        const zmp = (window as any).ZmpSDK;
        zmp.openChat({ type: 'oa', id: botUsername });
        return;
      } catch (err) {
        console.warn('ZMP openChat error:', err);
      }
    }
    alert(`[Mô phỏng Zalo]: Đang mở khung chat với Bot @${botUsername}. Hãy gửi mã 6 số để kết nối!`);
  }
};

