// ========== Recall Flow Pro (무제한 버전) ==========
// Recall Flow Pro - 공통 데이터 및 함수

// 덱 관리
const DeckManager = {
    // 현재 활성 덱 가져오기
    getCurrentDeck() {
        return localStorage.getItem('currentDeck') || 'default';
    },
    
    // 현재 덱 설정
    setCurrentDeck(deckName) {
        localStorage.setItem('currentDeck', deckName);
    },
    
    // 모든 덱 목록 가져오기
    getAllDecks() {
        const decksJson = localStorage.getItem('deckList');
        if (decksJson) {
            return JSON.parse(decksJson);
        }
        // 기본 덱 생성 및 저장
        const defaultDecks = [{
            name: 'default',
            displayName: '기본 덱',
            createdAt: new Date().toISOString()
        }];
        this.saveDecks(defaultDecks);
        return defaultDecks;
    },
    
    // 덱 목록 저장
    saveDecks(decks) {
        localStorage.setItem('deckList', JSON.stringify(decks));
    },
    
    // 새 덱 생성
    createDeck(displayName, extra) {
        const decks = this.getAllDecks();
        
        // 키 없이 30일이 지나면 덱 개수 제한
        const restrictions = License.getRestrictions();
        if (decks.length >= restrictions.maxDecks) {
            alert(`라이선스 키 없이는 덱을 최대 ${restrictions.maxDecks}개까지 만들 수 있습니다.\n\n🔑 라이선스 메뉴에서 키를 등록하면 무제한으로 쓸 수 있습니다.`);
            return null;
        }
        
        let name = 'deck_' + Date.now();
        while (decks.some(d => d.name === name)) name += '_';
        
        decks.push(Object.assign({
            name: name,
            displayName: displayName,
            createdAt: new Date().toISOString()
        }, extra || {}));
        
        this.saveDecks(decks);
        
        // 새 덱의 빈 데이터 생성
        const emptyData = RecallFlow.getDefaultData();
        localStorage.setItem('recallFlowData_' + name, JSON.stringify(emptyData));
        
        return name;
    },
    
    // 덱 삭제
    deleteDeck(deckName) {
        if (deckName === 'default') {
            return { success: false, message: '기본 덱은 삭제할 수 없습니다.' };
        }
        
        const decks = this.getAllDecks();
        const filtered = decks.filter(d => d.name !== deckName);
        
        if (filtered.length === decks.length) {
            return { success: false, message: '덱을 찾을 수 없습니다.' };
        }
        
        this.saveDecks(filtered);
        localStorage.removeItem('recallFlowData_' + deckName);
        
        // 현재 덱이 삭제된 경우 기본 덱으로 전환
        if (this.getCurrentDeck() === deckName) {
            this.setCurrentDeck('default');
        }
        
        return { success: true };
    },
    
    // 덱 이름 변경
    renameDeck(deckName, newDisplayName) {
        const decks = this.getAllDecks();
        const deck = decks.find(d => d.name === deckName);
        
        if (!deck) {
            return { success: false, message: '덱을 찾을 수 없습니다.' };
        }
        
        deck.displayName = newDisplayName;
        this.saveDecks(decks);
        
        return { success: true };
    },
    
    // 덱별 읽기 언어 저장 ('' = 기본)
    setDeckTts(deckName, lang) {
        const decks = this.getAllDecks();
        const deck = decks.find(d => d.name === deckName);
        if (!deck) return false;
        if (lang) deck.ttsLang = lang; else delete deck.ttsLang;
        this.saveDecks(decks);
        return true;
    },

    // 덱 정보 가져오기
    getDeckInfo(deckName) {
        const decks = this.getAllDecks();
        return decks.find(d => d.name === deckName);
    },
    
    // 덱 통계 가져오기
    getDeckStats(deckName) {
        const key = deckName === 'default' ? 'recallFlowData' : 'recallFlowData_' + deckName;
        const saved = localStorage.getItem(key);
        
        if (!saved) {
            return {
                totalCards: 0,
                backlog: 0,
                studying: 0,
                mastered: 0
            };
        }
        
        try {
            const data = JSON.parse(saved);
            return {
                totalCards: (data.backlog?.length || 0) + 
                           (data.currentStudy?.length || 0) +
                           (data.stage1?.length || 0) +
                           (data.stage2?.length || 0) +
                           (data.stage3?.length || 0) +
                           (data.box1?.length || 0) +
                           (data.box2?.length || 0) +
                           (data.box3?.length || 0) +
                           (data.box4?.length || 0) +
                           (data.mastered?.length || 0),
                backlog: data.backlog?.length || 0,
                studying: (data.currentStudy?.length || 0) +
                         (data.stage1?.length || 0) +
                         (data.stage2?.length || 0) +
                         (data.stage3?.length || 0) +
                         (data.box1?.length || 0) +
                         (data.box2?.length || 0) +
                         (data.box3?.length || 0) +
                         (data.box4?.length || 0),
                mastered: data.mastered?.length || 0
            };
        } catch (e) {
            return {
                totalCards: 0,
                backlog: 0,
                studying: 0,
                mastered: 0
            };
        }
    }
};

// 시스템 상태 (localStorage와 동기화)
const RecallFlow = {
    // 데이터 로드 (현재 덱 기준)
    loadData() {
        const currentDeck = DeckManager.getCurrentDeck();
        const key = currentDeck === 'default' ? 'recallFlowData' : 'recallFlowData_' + currentDeck;
        const saved = localStorage.getItem(key);
        if (saved) {
            try {
                return JSON.parse(saved);
            } catch (e) {
                console.error('데이터 로드 실패:', e);
                return this.getDefaultData();
            }
        }
        return this.getDefaultData();
    },

    // 기본 데이터 구조
    getDefaultData() {
        return {
            backlog: [],
            currentStudy: [],
            stage1: [],
            stage2: [],
            stage3: [],
            box1: [],
            box2: [],
            box3: [],
            box4: [],
            mastered: [],
            settings: {
                box1Size: 300,
                box2Size: 900,
                box3Size: 1800,
                box4Size: 3500
            }
        };
    },

    // 데이터 저장 (현재 덱 기준)
    saveData(data) {
        const currentDeck = DeckManager.getCurrentDeck();
        const key = currentDeck === 'default' ? 'recallFlowData' : 'recallFlowData_' + currentDeck;
        
        // 키 없이 30일이 지나면 카드 개수 제한 (이미 있는 카드는 그대로, 새로 늘리는 것만 막음)
        const restrictions = License.getRestrictions();
        if (!restrictions.isPro) {
            const newTotal = this.getStats(data).totalCards;
            if (newTotal > restrictions.maxCards && newTotal > this.getSavedCardCount(key)) {
                alert(`라이선스 키 없이는 카드를 최대 ${restrictions.maxCards.toLocaleString()}장까지 등록할 수 있습니다.\n\n현재: ${newTotal.toLocaleString()}장\n\n🔑 라이선스 메뉴에서 키를 등록하면 무제한으로 쓸 수 있습니다.`);
                return false;
            }
        }
        
        localStorage.setItem(key, JSON.stringify(data));
        return true;
    },

    // 저장되어 있는 카드 수 (현재 덱)
    getSavedCardCount(key) {
        try {
            const saved = JSON.parse(localStorage.getItem(key));
            if (!saved) return 0;
            const lists = ['backlog', 'currentStudy', 'stage1', 'stage2', 'stage3', 'box1', 'box2', 'box3', 'box4', 'mastered'];
            return lists.reduce((sum, k) => sum + (Array.isArray(saved[k]) ? saved[k].length : 0), 0);
        } catch (e) {
            return 0;
        }
    },

    // 전체 초기화 (현재 덱만)
    resetAll() {
        if (confirm('정말로 모든 데이터를 초기화하시겠습니까? 이 작업은 되돌릴 수 없습니다.')) {
            const currentDeck = DeckManager.getCurrentDeck();
            const key = currentDeck === 'default' ? 'recallFlowData' : 'recallFlowData_' + currentDeck;
            localStorage.removeItem(key);
            localStorage.removeItem('licenseDevice');
            alert('✅ 모든 데이터가 초기화되었습니다!');
            return true;
        }
        return false;
    },

    // 통계 계산
    getStats(data) {
        return {
            backlogCount: data.backlog.length,
            currentStudyCount: data.currentStudy.length,
            stage1Count: data.stage1.length,
            stage2Count: data.stage2.length,
            stage3Count: data.stage3.length,
            box1Count: data.box1.length,
            box2Count: data.box2.length,
            box3Count: data.box3.length,
            box4Count: data.box4.length,
            masteredCount: data.mastered.length,
            totalCards: data.backlog.length + data.currentStudy.length + 
                       data.stage1.length + data.stage2.length + data.stage3.length +
                       data.box1.length + data.box2.length + data.box3.length + 
                       data.box4.length + data.mastered.length
        };
    }
};

// 라이선스 관리
const License = {
    // 유효한 라이선스 키의 암호값(SHA-256) 목록
    // 새 키를 추가할 때는 키 원문이 아니라 암호값만 이 목록에 넣습니다.
    // 영구 키는 암호값 문자열만, 기간권 키는 { hash: '암호값', until: 'YYYY-MM-DD' } 로 넣습니다 (until 날짜 끝까지 사용 가능).
    validKeyHashes: [
        '77f75faffbacd4dd6dd9b86ada3f20b6e10520fd7e23cc91cd71837ca82ce5db',
        { hash: 'd2b6a728363822ea34db59e37a78b648fa107b96024424be2979893f622a2d79', until: '2027-03-27' }, // 3개월권 (2026-12-27 발급)
    ],

    // 감사 키: 입력하면 7일 연장 (마지막 사용 후 7일이 지나야 다시, 최대 9번)
    THANKS_KEY_HASH: 'df3145eb9e053a1eb6144390a38bca703508d32b82cf39d2ec0f05fd50099118',
    THANKS_DAYS: 7,
    THANKS_MAX: 9,

    // 키 없이 모든 기능을 쓸 수 있는 기간 (첫 사용일부터, 일)
    FULL_ACCESS_DAYS: 30,

    // 키 없이 30일이 지난 뒤의 제한 (일반 버전과 같음)
    LIMIT_MAX_DECKS: 3,
    LIMIT_MAX_CARDS: 10000,

    // SHA-256 (UTF-8 문자열 → 16진수 문자열, 동기 방식)
    sha256(str) {
        const utf8 = unescape(encodeURIComponent(str));
        const bytes = [];
        for (let i = 0; i < utf8.length; i++) bytes.push(utf8.charCodeAt(i));
        const K = [
            0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
            0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
            0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
            0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
            0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
            0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
            0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
            0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
        ];
        const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
        const bitLen = bytes.length * 8;
        bytes.push(0x80);
        while (bytes.length % 64 !== 56) bytes.push(0);
        const hi = Math.floor(bitLen / 0x100000000);
        const lo = bitLen >>> 0;
        bytes.push((hi >>> 24) & 0xff, (hi >>> 16) & 0xff, (hi >>> 8) & 0xff, hi & 0xff,
                   (lo >>> 24) & 0xff, (lo >>> 16) & 0xff, (lo >>> 8) & 0xff, lo & 0xff);
        const rotr = (x, n) => (x >>> n) | (x << (32 - n));
        const W = new Array(64);
        for (let i = 0; i < bytes.length; i += 64) {
            for (let t = 0; t < 16; t++) {
                W[t] = ((bytes[i + t * 4] << 24) | (bytes[i + t * 4 + 1] << 16) |
                        (bytes[i + t * 4 + 2] << 8) | bytes[i + t * 4 + 3]) >>> 0;
            }
            for (let t = 16; t < 64; t++) {
                const s0 = rotr(W[t - 15], 7) ^ rotr(W[t - 15], 18) ^ (W[t - 15] >>> 3);
                const s1 = rotr(W[t - 2], 17) ^ rotr(W[t - 2], 19) ^ (W[t - 2] >>> 10);
                W[t] = (W[t - 16] + s0 + W[t - 7] + s1) >>> 0;
            }
            let [a, b, c, d, e, f, g, h] = H;
            for (let t = 0; t < 64; t++) {
                const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
                const ch = (e & f) ^ (~e & g);
                const t1 = (h + S1 + ch + K[t] + W[t]) >>> 0;
                const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
                const maj = (a & b) ^ (a & c) ^ (b & c);
                const t2 = (S0 + maj) >>> 0;
                h = g; g = f; f = e; e = (d + t1) >>> 0;
                d = c; c = b; b = a; a = (t1 + t2) >>> 0;
            }
            H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
            H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
        }
        return H.map(x => x.toString(16).padStart(8, '0')).join('');
    },

    // 라이선스 키 검증 (입력 키의 암호값을 목록과 비교)
    // 입력 키에 맞는 목록 항목 찾기 → { hash, until } (until 없으면 영구) 또는 null
    findKeyEntry(key) {
        if (!key || typeof key !== 'string') return null;
        const trimmed = key.trim();
        if (!trimmed) return null;
        // 영문 키는 대소문자 구분 없이 확인
        const candidates = [this.sha256(trimmed), this.sha256(trimmed.toUpperCase())];
        for (const item of this.validKeyHashes) {
            const hash = typeof item === 'string' ? item : item.hash;
            const until = typeof item === 'string' ? null : (item.until || null);
            if (candidates.includes(hash)) return { hash: hash, until: until };
        }
        return null;
    },

    // 기간권 키의 기간이 끝났는지 (until 날짜의 그 지역 시각 23:59:59까지 사용 가능)
    isEntryExpired(entry) {
        if (!entry || !entry.until) return false;
        const end = new Date(entry.until + 'T23:59:59');
        if (isNaN(end.getTime())) return true;
        return Date.now() > end.getTime();
    },

    // 키의 끝나는 날 (영구면 null)
    getKeyUntil(key) {
        const entry = this.findKeyEntry(key);
        return entry ? entry.until : null;
    },

    // 라이선스 키 검증 (목록에 있고, 기간권이면 기간 안일 때만)
    validateKey(key) {
        const entry = this.findKeyEntry(key);
        return !!entry && !this.isEntryExpired(entry);
    },

    // 감사 키인지
    isThanksKey(key) {
        if (!key || typeof key !== 'string') return false;
        return this.sha256(key.trim()) === this.THANKS_KEY_HASH;
    },

    // 감사 키 사용 기록
    getThanksInfo() {
        const count = parseInt(localStorage.getItem('thanksCount')) || 0;
        const lastAt = localStorage.getItem('thanksLastAt');
        const bonusUntil = localStorage.getItem('bonusUntil');
        return {
            count: count,
            lastAt: lastAt && !isNaN(new Date(lastAt).getTime()) ? lastAt : null,
            bonusUntil: bonusUntil && !isNaN(new Date(bonusUntil).getTime()) ? bonusUntil : null
        };
    },

    // 프로 기능을 쓸 수 있는 마지막 시각 (키 없을 때)
    getAccessEnd() {
        const DAY = 24 * 60 * 60 * 1000;
        const base = new Date(this.getFirstUsedAt()).getTime() + this.FULL_ACCESS_DAYS * DAY;
        const bonus = this.getThanksInfo().bonusUntil;
        return Math.max(base, bonus ? new Date(bonus).getTime() : 0);
    },

    // 감사 키 사용: 7일 연장
    redeemThanks() {
        const DAY = 24 * 60 * 60 * 1000;
        const info = this.getThanksInfo();
        const now = Date.now();
        if (info.count >= this.THANKS_MAX ||
            (info.lastAt && now - new Date(info.lastAt).getTime() < this.THANKS_DAYS * DAY)) {
            return { success: false, message: '이미 받으셨어요 🙏' };
        }
        const start = Math.max(now, this.getAccessEnd());
        localStorage.setItem('bonusUntil', new Date(start + this.THANKS_DAYS * DAY).toISOString());
        localStorage.setItem('thanksCount', String(info.count + 1));
        localStorage.setItem('thanksLastAt', new Date(now).toISOString());
        return { success: true, message: '고맙습니다 🙏' };
    },

    // 백업 파일에 넣을 기록
    getBackupMeta() {
        const info = this.getThanksInfo();
        const meta = { firstUsedAt: this.getFirstUsedAt(), thanksCount: info.count };
        if (info.lastAt) meta.thanksLastAt = info.lastAt;
        if (info.bonusUntil) meta.bonusUntil = info.bonusUntil;
        return meta;
    },

    // 백업 불러올 때: 첫 사용일은 더 이른 날, 횟수는 더 큰 값, 날짜들은 더 늦은 날 유지
    mergeBackupMeta(meta) {
        if (!meta) return;
        this.mergeFirstUsedAt(meta.firstUsedAt);
        const info = this.getThanksInfo();
        const n = parseInt(meta.thanksCount);
        if (!isNaN(n) && n > info.count) localStorage.setItem('thanksCount', String(Math.min(n, this.THANKS_MAX)));
        const later = (key, val, cur) => {
            if (!val || isNaN(new Date(val).getTime())) return;
            if (!cur || new Date(val).getTime() > new Date(cur).getTime()) {
                localStorage.setItem(key, new Date(val).toISOString());
            }
        };
        later('thanksLastAt', meta.thanksLastAt, info.lastAt);
        later('bonusUntil', meta.bonusUntil, info.bonusUntil);
    },

    // 첫 사용 시각 (없으면 지금으로 기록)
    getFirstUsedAt() {
        let firstUsedAt = localStorage.getItem('firstUsedAt');
        if (!firstUsedAt || isNaN(new Date(firstUsedAt).getTime())) {
            firstUsedAt = new Date().toISOString();
            localStorage.setItem('firstUsedAt', firstUsedAt);
        }
        return firstUsedAt;
    },

    // 백업 파일의 첫 사용 시각과 비교해 더 이른 날짜로 기록
    mergeFirstUsedAt(dateStr) {
        if (!dateStr || isNaN(new Date(dateStr).getTime())) return;
        const current = this.getFirstUsedAt();
        if (new Date(dateStr).getTime() < new Date(current).getTime()) {
            localStorage.setItem('firstUsedAt', new Date(dateStr).toISOString());
        }
    },

    // 유효한 키가 등록되어 있는지
    hasValidKey() {
        const info = this.getLicenseInfo();
        return info.hasLicense && this.validateKey(info.licenseKey);
    },

    // 프로 기능 전부 사용 가능 여부 (유효한 키, 또는 첫 사용 후 30일 이내)
    isPro() {
        if (this.hasValidKey()) return true;
        return Date.now() < this.getAccessEnd();
    },

    // 덱·카드 제한
    getRestrictions() {
        if (this.isPro()) {
            return { maxDecks: Infinity, maxCards: Infinity, isPro: true };
        }
        return { maxDecks: this.LIMIT_MAX_DECKS, maxCards: this.LIMIT_MAX_CARDS, isPro: false };
    },

    // 카드 추가 전 개수 제한 확인 (안 되면 안내 후 false)
    canAddCards(currentTotal, adding) {
        const restrictions = this.getRestrictions();
        if (restrictions.isPro || adding <= 0) return true;
        if (currentTotal + adding > restrictions.maxCards) {
            alert(`라이선스 키 없이는 카드를 최대 ${restrictions.maxCards.toLocaleString()}장까지 등록할 수 있습니다.\n\n현재: ${currentTotal.toLocaleString()}장\n\n🔑 라이선스 메뉴에서 키를 등록하면 무제한으로 쓸 수 있습니다.`);
            return false;
        }
        return true;
    },

    // 프로 전용 기능 사용 전 확인 (안 되면 안내 후 false)
    requirePro(featureName) {
        if (this.isPro()) return true;
        alert(`🔒 ${featureName}\n\n이 기능은 라이선스 키를 등록하면 쓸 수 있습니다.\n\n🔑 라이선스 메뉴에서 키를 등록하세요.`);
        return false;
    },

    // 라이선스 정보 가져오기
    getLicenseInfo() {
        // 감사 키가 정식 키로 저장돼 있으면 지움 (정식 라이선스 아님)
        if (this.isThanksKey(localStorage.getItem('licenseKey'))) {
            localStorage.removeItem('licenseKey');
            localStorage.removeItem('licenseDevice');
            localStorage.removeItem('licenseActivatedAt');
        }
        const licenseKey = localStorage.getItem('licenseKey');
        const deviceId = localStorage.getItem('licenseDevice');
        const activatedAt = localStorage.getItem('licenseActivatedAt');
        
        return {
            hasLicense: !!licenseKey,
            licenseKey: licenseKey,
            deviceId: deviceId,
            activatedAt: activatedAt
        };
    },
    
    // 라이선스 활성화 (Pro 버전 - 간단)
    activate(key) {
        const entry = this.findKeyEntry(key);
        if (entry && this.isEntryExpired(entry)) {
            return { success: false, message: '기간이 끝난 라이선스 키입니다.' };
        }
        if (!this.validateKey(key)) {
            return { 
                success: false, 
                message: '유효하지 않은 라이선스 키입니다.' 
            };
        }
        
        const deviceId = this.getDeviceId();
        
        localStorage.setItem('licenseKey', key.trim());
        localStorage.setItem('licenseDevice', deviceId);
        localStorage.setItem('licenseActivatedAt', new Date().toISOString());
        
        return { 
            success: true, 
            message: '라이선스가 활성화되었습니다!' 
        };
    },
    
    
    // 기기 고유 ID 생성
    getDeviceId() {
        // 더 안정적인 fingerprint (시간과 무관한 값만 사용)
        const fingerprint = [
            navigator.userAgent,
            navigator.language,
            screen.width + 'x' + screen.height + 'x' + screen.colorDepth,
            navigator.hardwareConcurrency || 'unknown',
            navigator.platform
        ].join('|');
        
        return btoa(fingerprint);
    },

    // 라이선스 체크 (Pro 버전 - 기기 무제한)
    check() {
        const licenseInfo = this.getLicenseInfo();
        
        // 라이선스 키가 없으면
        if (!licenseInfo.hasLicense) {
            return { 
                valid: false, 
                reason: '라이선스 키가 등록되지 않았습니다.',
                needActivation: true 
            };
        }
        
        // 기간권 키 기간 끝남
        const entry = this.findKeyEntry(licenseInfo.licenseKey);
        if (entry && this.isEntryExpired(entry)) {
            return { valid: false, expired: true, until: entry.until, reason: `라이선스 기간이 끝났습니다 (${entry.until}까지).`, needActivation: true };
        }

        // 라이선스 키 검증
        if (!this.validateKey(licenseInfo.licenseKey)) {
            return { 
                valid: false, 
                reason: '유효하지 않은 라이선스 키입니다.',
                needActivation: true 
            };
        }
        
        // 기기 체크 (정보만 기록, 차단 안 함)
        const currentDeviceId = this.getDeviceId();
        const isDifferentDevice = licenseInfo.deviceId !== currentDeviceId;
        
        return { 
            valid: true,
            until: entry ? entry.until : null,
            isDifferentDevice: isDifferentDevice
        };
    },

    // 라이선스 정보 가져오기 (상세)
    getInfo() {
        const info = this.getLicenseInfo();
        
        return {
            licenseKey: info.licenseKey || null,
            fullKey: info.licenseKey,
            deviceId: this.getDeviceId(),
            registeredDevice: info.deviceId,
            activatedAt: info.activatedAt,
            isRegistered: info.hasLicense,
            isValid: this.check().valid,
            until: info.licenseKey ? this.getKeyUntil(info.licenseKey) : null
        };
    },
    

    // 라이선스 해제
    deactivate() {
        if (confirm('이 컴퓨터의 라이선스를 해제하시겠습니까?\n\n해제 후 다른 컴퓨터에서 같은 키로 등록할 수 있습니다.')) {
            localStorage.removeItem('licenseKey');
            localStorage.removeItem('licenseDevice');
            localStorage.removeItem('licenseActivatedAt');
            alert('라이선스가 해제되었습니다.');
            return true;
        }
        return false;
    }
};

// 페이지 시작 시 라이선스 자동 체크
function checkLicenseOnLoad() {
    // 첫 사용 시각 기록 (키가 없어도 앱은 막지 않고, 30일 뒤에는 기능만 제한)
    License.getFirstUsedAt();
    return true;
}

// 라이선스 활성화 화면
function showLicenseActivation() {
    // License 객체를 전역으로 보존
    window.LicenseBackup = License;
    
    // 활성화 함수를 미리 전역으로 정의
    window.activateLicense = function() {
        const input = document.getElementById('license-key-input');
        const key = input ? input.value.trim() : '';
        const message = document.getElementById('activation-message');
        
        if (!key) {
            showMessage('라이선스 키를 입력하세요.', 'error');
            return;
        }
        
        try {
            const License = window.LicenseBackup;
            const result = License.isThanksKey(key) ? License.redeemThanks() : License.activate(key);
            
            if (result.success && License.isThanksKey(key)) {
                showMessage(result.message, 'success');
                setTimeout(() => location.reload(), 1500);
            } else if (result.success) {
                showMessage(result.message + ' 페이지를 새로고침합니다...', 'success');
                setTimeout(() => location.reload(), 1500);
            } else {
                showMessage(result.message, License.isThanksKey(key) ? 'info' : 'error');
            }
        } catch (e) {
            showMessage('오류: ' + e.message, 'error');
            console.error(e);
        }
    };
    
    window.showMessage = function(text, type) {
        const message = document.getElementById('activation-message');
        if (message) {
            message.style.display = 'block';
            
            if (type === 'success') {
                message.style.background = '#c6f6d5';
                message.style.color = '#22543d';
            } else if (type === 'error') {
                message.style.background = '#fed7d7';
                message.style.color = '#742a2a';
            } else if (type === 'info') {
                message.style.background = '#bee3f8';
                message.style.color = '#2c5282';
            }
            
            message.textContent = text;
        }
    };
    
    document.body.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: center; min-height: 100vh; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px;">
            <div style="background: white; padding: 40px; border-radius: 12px; text-align: center; max-width: 500px; width: 100%;">
                <h1 style="margin-bottom: 20px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">
                    <img src="logo.png" alt="" style="height: 1.1em; width: auto; vertical-align: -0.2em;"> Recall Flow
                </h1>
                <h2 style="color: #2d3748; margin-bottom: 30px;">라이선스 활성화</h2>
                
                <p style="color: #718096; margin-bottom: 20px; text-align: left;">
                    라이선스 키를 입력하세요.
                </p>
                
                <input 
                    type="text" 
                    id="license-key-input" 
                    placeholder="라이선스 키"
                    style="width: 100%; padding: 15px; border: 2px solid #e2e8f0; border-radius: 8px; font-size: 16px; text-align: center; text-transform: uppercase; font-family: monospace; margin-bottom: 20px;"
                    maxlength="40"
                />
                
                <button 
                    id="activate-btn"
                    style="width: 100%; padding: 15px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; border: none; border-radius: 8px; font-size: 16px; font-weight: bold; cursor: pointer; margin-bottom: 10px;"
                >
                    활성화
                </button>
                
                <button 
                    id="cancel-activation-btn"
                    style="width: 100%; padding: 15px; background: white; color: #667eea; border: 2px solid #667eea; border-radius: 8px; font-size: 16px; font-weight: bold; cursor: pointer; margin-bottom: 10px;"
                >
                    돌아가기
                </button>
                
                <div id="activation-message" style="margin-top: 20px; padding: 15px; border-radius: 8px; display: none;"></div>
            </div>
        </div>
    `;
    
    // DOM이 준비된 후 이벤트 리스너 추가
    setTimeout(() => {
        const btn = document.getElementById('activate-btn');
        const input = document.getElementById('license-key-input');
        
        if (btn) {
            btn.addEventListener('click', window.activateLicense);
        }
        
        const cancelBtn = document.getElementById('cancel-activation-btn');
        if (cancelBtn) {
            cancelBtn.addEventListener('click', function() {
                location.reload();
            });
        }
        
        if (input) {
            input.addEventListener('keypress', function(e) {
                if (e.key === 'Enter') {
                    window.activateLicense();
                }
            });
            input.focus();
        }
    }, 100);
}

// 네비게이션 바 생성
function createNavbar(activePage) {
    const pages = [
        { name: 'index', label: '🏠', url: 'index.html' },
        { name: 'study', label: '📖', url: 'study.html' },
        { name: 'boxes', label: '📦', url: 'boxes.html' },
        { name: 'backlog', label: '📚', url: 'backlog.html' },
        { name: 'decks', label: '🗂️', url: 'decks.html' },
        { name: 'settings', label: '⚙️', url: 'settings.html' },
        { name: 'license', label: '🔑', url: 'license.html' }
    ];

    const currentDeck = DeckManager.getCurrentDeck();
    const deckInfo = DeckManager.getDeckInfo(currentDeck);
    const allDecks = DeckManager.getAllDecks();

    const navbar = document.createElement('div');
    navbar.className = 'navbar';
    
    navbar.innerHTML = `
        <div class="navbar-brand"><img src="logo.png" alt="" style="height: 1.1em; width: auto; vertical-align: -0.2em;"> Recall Flow</div>
        <div style="display: flex; align-items: center; gap: 15px;">
            <div style="display: flex; align-items: center; gap: 8px;">
                <select id="deck-selector" onchange="switchDeck(this.value)" style="padding: 6px 12px; border: 2px solid #e2e8f0; border-radius: 6px; font-size: 14px; cursor: pointer; max-width: 150px;">
                    ${allDecks.map(deck => `
                        <option value="${deck.name}" ${deck.name === currentDeck ? 'selected' : ''}>
                            ${deck.displayName}
                        </option>
                    `).join('')}
                </select>
            </div>
            <div class="navbar-menu">
                ${pages.map(page => `
                    <a href="${page.url}" class="nav-link ${activePage === page.name ? 'active' : ''}" title="${getPageTitle(page.name)}">
                        ${page.label}
                    </a>
                `).join('')}
            </div>
        </div>
    `;
    
    return navbar;
}

// 페이지 제목 가져오기 (tooltip용)
function getPageTitle(pageName) {
    const titles = {
        'index': '메인',
        'study': '학습',
        'boxes': '상자',
        'backlog': '대기풀',
        'decks': '덱 관리',
        'settings': '설정',
        'license': '라이선스'
    };
    return titles[pageName] || '';
}

// 덱 전환 함수
function switchDeck(deckName) {
    DeckManager.setCurrentDeck(deckName);
    location.reload();
}

// TTS (Text-to-Speech) 모듈
const TTS = {
    // 설정 가져오기
    getSettings() {
        return {
            enabled: localStorage.getItem('ttsEnabled') !== 'false', // 기본 활성화
            autoPlay: localStorage.getItem('ttsAutoPlay') === 'true', // 기본 비활성화
            language: localStorage.getItem('ttsLanguage') || 'auto', // auto, ko-KR, en-US, ja-JP, zh-CN
            rate: parseFloat(localStorage.getItem('ttsRate')) || 1.0, // 속도 (0.5 - 2.0)
            pitch: parseFloat(localStorage.getItem('ttsPitch')) || 1.0, // 높낮이 (0.5 - 2.0)
            volume: parseFloat(localStorage.getItem('ttsVolume')) || 1.0 // 음량 (0.0 - 1.0)
        };
    },
    
    // 설정 저장
    saveSetting(key, value) {
        localStorage.setItem(key, value);
    },
    
    // 언어 자동 감지
    detectLanguage(text) {
        if (!text) return 'en-US';
        
        // 한글 포함 시
        if (/[ㄱ-ㅎ|ㅏ-ㅣ|가-힣]/.test(text)) return 'ko-KR';
        
        // 일본어 포함 시
        if (/[\u3040-\u309F\u30A0-\u30FF]/.test(text)) return 'ja-JP';
        
        // 중국어 포함 시
        if (/[\u4E00-\u9FFF]/.test(text)) return 'zh-CN';
        
        // 기본: 영어
        return 'en-US';
    },
    
    // 음성 재생
    speak(text, options = {}) {
        if (!text || text.trim() === '') return;
        
        // Web Speech API 지원 확인
        if (!('speechSynthesis' in window)) {
            console.warn('TTS not supported in this browser');
            return;
        }
        
        // 프로 전용 기능: 키 없이 30일이 지나면 잠김 (직접 누른 경우에만 안내)
        if (!License.isPro()) {
            if (options.force) License.requirePro('음성 TTS');
            return;
        }
        
        const settings = this.getSettings();
        
        // TTS 비활성화 시
        if (!settings.enabled && !options.force) return;
        
        // 기존 음성 중지
        speechSynthesis.cancel();
        
        const utterance = new SpeechSynthesisUtterance(text);
        
        // 언어 설정
        const lang = options.language || settings.language;
        utterance.lang = lang === 'auto' ? this.detectLanguage(text) : lang;
        
        // 속도, 높낮이, 음량 설정
        utterance.rate = options.rate || settings.rate;
        utterance.pitch = options.pitch || settings.pitch;
        utterance.volume = options.volume || settings.volume;
        
        // 음성 선택 (가능하면 좋은 품질의 음성)
        const voices = speechSynthesis.getVoices();
        const voice = voices.find(v => v.lang === utterance.lang) || voices[0];
        if (voice) utterance.voice = voice;
        
        // 재생
        speechSynthesis.speak(utterance);
        
        return utterance;
    },
    
    // 덱별 읽기 언어 ('' = 기본)
    DECK_LANGS: [
        ['', '기본 (전체 설정 따름)'],
        ['ko-KR', '한국어'],
        ['en-US', '영어 (미국)'],
        ['en-GB', '영어 (영국)'],
        ['ja-JP', '일본어'],
        ['zh-CN', '중국어 (간체)'],
        ['hanja-ko', '한자 (뒷면 훈음을 한국어로)']
    ],

    // 기본 덱 종류 (기본 덱 버튼으로 추가한 덱) → 읽기 언어
    basicDeckLang(deck) {
        if (!deck) return '';
        const id = deck.basicDeckId || '';
        const name = deck.displayName || '';
        if (id.startsWith('hanja-') || /^한자 (준)?\d급$/.test(name)) return 'hanja-ko';
        if (id.startsWith('hsk-') || /^HSK \d급$/.test(name)) return 'zh-CN';
        if (id.startsWith('ja-') || /^상용한자 /.test(name)) return 'ja-JP';
        if (id.startsWith('en-') || /^영단어 /.test(name)) return 'en-US';
        return '';
    },

    // 현재 덱의 읽기 언어: 덱에서 고른 언어 > 기본 덱 종류 > '' (전체 설정)
    getDeckLang() {
        const deck = DeckManager.getDeckInfo(DeckManager.getCurrentDeck());
        if (deck && deck.ttsLang) return { lang: deck.ttsLang, basic: !!this.basicDeckLang(deck) };
        const b = this.basicDeckLang(deck);
        return { lang: b, basic: !!b };
    },

    // 카드 한 면 읽기 (덱 언어 반영)
    speakCard(card, side, options = {}) {
        if (!card) return;
        const { lang, basic } = this.getDeckLang();
        const front = String(card.front || '');
        const back = String(card.back || '');
        // 괄호 안 내용·번호 표시(①②) 빼기
        const plain = t => t.replace(/[①②③④]/g, '').replace(/\s*\([^)]*\)/g, '').trim();
        // 괄호만 벗기고 내용은 살리기 (ひ(く) → ひく)
        const unwrap = t => t.replace(/[()]/g, '');

        if (!lang) {
            return this.speak(side === 'back' ? back : front, options);
        }
        if (lang === 'hanja-ko') {
            // 앞면 한자 대신 뒷면 훈음을 한국어로 (성(姓) 같은 괄호 속 한자는 뺌)
            const text = back.replace(/\([^)]*[\u3400-\u9FFF\uF900-\uFAFF][^)]*\)/g, '').replace(/\s*\/\s*/g, ', ');
            return this.speak(text, { ...options, language: 'ko-KR' });
        }
        if (side === 'front') {
            return this.speak(basic ? plain(front) : front, { ...options, language: lang });
        }
        // 뒷면
        if (basic && lang === 'ja-JP') {
            // 뒷면의 가나 부분만 일본어로 (한글 뜻은 읽지 않음)
            const kana = back.split(' · ').find(t => /[\u3040-\u30FF]/.test(t)) || back;
            return this.speak(unwrap(kana).replace(/\s*\/\s*/g, '、'), { ...options, language: 'ja-JP' });
        }
        if (basic && lang === 'zh-CN') {
            const i = back.indexOf(' · ');
            return this.speak(i >= 0 ? back.slice(i + 3) : back, { ...options, language: 'ko-KR' });
        }
        if (basic) {
            return this.speak(back, { ...options, language: 'auto' });
        }
        // 직접 만든 덱: 뒷면은 전체 설정대로
        return this.speak(back, options);
    },

    // 음성 중지
    stop() {
        speechSynthesis.cancel();
    },
    
    // 사용 가능한 언어 목록
    getAvailableLanguages() {
        const voices = speechSynthesis.getVoices();
        const languages = new Set();
        
        voices.forEach(voice => {
            languages.add(voice.lang);
        });
        
        return Array.from(languages).sort();
    },
    
    // 음성 목록 로드 (비동기)
    loadVoices() {
        return new Promise((resolve) => {
            const voices = speechSynthesis.getVoices();
            if (voices.length > 0) {
                resolve(voices);
            } else {
                speechSynthesis.onvoiceschanged = () => {
                    resolve(speechSynthesis.getVoices());
                };
            }
        });
    }
};
