
import { createClient } from
    'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const supabase = createClient(
    'https://zlatttawwddtmcdawaus.supabase.co',
    'sb_publishable_KATMpLDxLxKE6nYj194bSg_XhBT6WDg'
);

const $ = id => document.getElementById(id);

function report(message) {
    $('status').textContent = message;
}

function today() {
    return new Date().toLocaleDateString('sv-SE');
}

$('date').value = today();

// ログイン
$('loginButton').onclick = async () => {
    const { error } =
        await supabase.auth.signInWithPassword({
            email: $('email').value,
            password: $('password').value
        });

    if (error) {
        report(error.message);
        return;
    }

    $('password').value = '';
    report('');
    await initialize();
};

// ログアウト
$('logoutButton').onclick = async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
        report(error.message);
        return;
    }

    $('logs').replaceChildren();
    $('total').textContent = '';
    await initialize();
};

// ログイン状態の確認
async function initialize() {
    const { data: { session } } =
        await supabase.auth.getSession();

    $('login').hidden = !!session;
    $('dashboard').hidden = !session;

    if (session) {
        await loadLogs();
    }
}

// 学習記録の保存
$('studyForm').onsubmit = async event => {
    event.preventDefault();

    const { error } = await supabase
        .from('study_logs')
        .insert({
            study_date: $('date').value,
            subject: $('subject').value,
            duration: Number($('duration').value),
            understanding:
                Number($('understanding').value),
            memo: $('memo').value
        });

    if (error) {
        report(error.message);
        return;
    }

    $('studyForm').reset();
    $('date').value = today();
    report('保存しました');
    await loadLogs();
};

// 学習履歴の取得
async function loadLogs() {
    const { data, error } = await supabase
        .from('study_logs')
        .select('*')
        .order('study_date', { ascending: false })
        .order('id', { ascending: false })
        .limit(100);

    if (error) {
        report(error.message);
        return;
    }

    const total = data.reduce(
        (sum, log) => sum + log.duration, 0
    );

    $('total').textContent =
        `直近100件の合計：${(total / 60).toFixed(1)}時間`;

    $('logs').replaceChildren();

    data.forEach(log => {
        const item = document.createElement('div');
        item.className = 'log';

        item.textContent =
            `${log.study_date} | ${log.subject}\n` +
            `${log.duration}分 | 理解度 ${log.understanding}/5\n` +
            `${log.memo || ''}`;

        $('logs').appendChild(item);
    });
}

initialize();
