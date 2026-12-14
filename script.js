// ===================================
// Supabase 接続設定
// ===================================

const SUPABASE_URL = "https://vueiuqrigukyfbapfjbc.supabase.co";
const SUPABASE_KEY = "sb_publishable_5aNzc84RaXvbB-GSewBq7Q_MEQVrcTe";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

// ===================================
// 管理者設定・共通データ
// ===================================

const ADMIN_UID = "fdaed81d-e52b-46ff-bf70-73a089881f5b";

let isAdmin = false;
let isLoggedIn = false;
let songs = [];
let currentSort = "added";

const $ = id => document.getElementById(id);

const songList = $("song-list");
const searchInput = $("search-input");
const sortButton = $("sort-button");
const sortOptions = $("sort-options");
const sortOptionButtons = document.querySelectorAll(".sort-option");

const addSongButton = $("add-song-button");

const loginEmail = $("login-email");
const loginPassword = $("login-password");
const loginButton = $("login-button");
const logoutButton = $("logout-button");
const loginMessage = $("login-message");

const adminOpenButton = $("admin-open-button");
const loginArea = $("login-area");
const addSongArea = $("add-song-area");

// ===================================
// 文字列の正規化
// ===================================

function normalizeText(value) {
    return String(value || "")
        .normalize("NFKC")
        .toLocaleLowerCase("ja")
        .replace(/[\s\p{P}\p{S}]/gu, "");
}

// ===================================
// 曲データ読み込み
// ===================================

async function loadSongs() {
    const { data, error } = await supabaseClient
        .from("songs")
        .select("*")
        .order("added_at", { ascending: false });

    if (error) {
        console.error("曲読み込みエラー:", error);

        if (songList) {
            songList.textContent = "曲を読み込めませんでした 🫧";
        }

        return;
    }

    const { data: rights, error: rightsError } = await supabaseClient
        .from("song_rights")
        .select("song_id, jasrac_code, nextone_code");

    if (rightsError) {
        console.error("管理番号読み込みエラー:", rightsError);
    }

    const rightsMap = new Map(
        (rights || []).map(r => [String(r.song_id), r])
    );

    songs = (data || []).map(song => {
        const r = rightsMap.get(String(song.id));

        return {
            id: song.id,
            title: song.title || "",
            titleReading: song.title_reading || "",
            artist: song.artist || "",
            artistReading: song.artist_reading || "",
            addedAt: song.added_at,
            jasracCode: r?.jasrac_code || "",
            nextoneCode: r?.nextone_code || ""
        };
    });

    updateSongs();
}

// ===================================
// 曲一覧・検索・並び替え
// ===================================

function updateSongs() {
    let filtered = [...songs];

    const keyword = normalizeText(searchInput?.value);

    if (keyword) {
        filtered = filtered.filter(song =>
            [
                song.title,
                song.titleReading,
                song.artist,
                song.artistReading
            ].some(value =>
                normalizeText(value).includes(keyword)
            )
        );
    }

    if (currentSort === "title") {
        filtered.sort((a, b) =>
            a.titleReading.localeCompare(b.titleReading, "ja")
        );
    } else if (currentSort === "artist") {
        filtered.sort((a, b) =>
            a.artistReading.localeCompare(b.artistReading, "ja")
        );
    } else if (currentSort === "added") {
        filtered.sort((a, b) =>
            new Date(b.addedAt) - new Date(a.addedAt)
        );
    }

    displaySongs(filtered);
}

function displaySongs(songArray) {
    if (!songList) return;

    songList.innerHTML = "";

    if (!songArray.length) {
        songList.textContent =
            "該当する曲が見つかりませんでした 🫧";
        return;
    }

    songArray.forEach(song => {
        const card = document.createElement("div");
        card.className = "song-card";

        const title = document.createElement("p");
        title.className = "song-title";
        title.textContent = song.title;

        const artist = document.createElement("p");
        artist.className = "artist-name";
        artist.textContent = "Artist：" + song.artist;

        card.append(title, artist);

        if (isAdmin) {
            const rightsButton = document.createElement("button");
            rightsButton.textContent = "管理番号 📝";
            rightsButton.addEventListener("click", () =>
                editSongRights(song)
            );

            const editButton = document.createElement("button");
            editButton.textContent = "編集 ✏️";
            editButton.className = "edit-button";
            editButton.addEventListener("click", () =>
                editSong(song)
            );

            const deleteButton = document.createElement("button");
            deleteButton.textContent = "削除 🗑️";
            deleteButton.className = "delete-button";
            deleteButton.addEventListener("click", () =>
                deleteSong(song)
            );

            card.append(rightsButton, editButton, deleteButton);
        }

        songList.appendChild(card);
    });
}

searchInput?.addEventListener("input", updateSongs);

sortButton?.addEventListener("click", () => {
    sortOptions?.classList.toggle("open");
});

sortOptionButtons.forEach(button => {
    button.addEventListener("click", () => {
        currentSort = button.dataset.value;

        sortOptionButtons.forEach(option =>
            option.classList.remove("active")
        );

        button.classList.add("active");

        if (sortButton) {
            sortButton.textContent =
                button.textContent.trim() + " 🫧";
        }

        sortOptions?.classList.remove("open");

        updateSongs();
    });
});

document.addEventListener("click", event => {
    if (!event.target.closest(".custom-select")) {
        sortOptions?.classList.remove("open");
    }
});

// ===================================
// 管理番号の保存
// ===================================

async function saveSongRights(songId, jasrac, nextone) {
    if (!jasrac && !nextone) {
        return await supabaseClient
            .from("song_rights")
            .delete()
            .eq("song_id", songId);
    }

    return await supabaseClient
        .from("song_rights")
        .upsert({
            song_id: songId,
            jasrac_code: jasrac || null,
            nextone_code: nextone || null,
            updated_at: new Date().toISOString()
        }, {
            onConflict: "song_id"
        });
}

// ===================================
// 曲追加
// ===================================

addSongButton?.addEventListener("click", async () => {
    if (!isAdmin) {
        alert("管理者のみ追加できます！");
        return;
    }

    const title = $("new-title")?.value.trim() || "";
    const titleReading =
        $("new-title-reading")?.value.trim() || "";
    const artist = $("new-artist")?.value.trim() || "";
    const artistReading =
        $("new-artist-reading")?.value.trim() || "";

    const jasrac =
        $("new-jasrac-code")?.value.trim() || "";
    const nextone =
        $("new-nextone-code")?.value.trim() || "";

    if (!title || !titleReading || !artist || !artistReading) {
        alert("曲名・読み方・アーティスト名をすべて入力してね！");
        return;
    }

    const { data, error } = await supabaseClient
        .from("songs")
        .insert([{
            title,
            title_reading: titleReading,
            artist,
            artist_reading: artistReading
        }])
        .select()
        .single();

    if (error) {
        console.error("曲追加エラー:", error);
        alert("曲を追加できませんでした");
        return;
    }

    if (jasrac || nextone) {
        const { error: rightsError } =
            await saveSongRights(data.id, jasrac, nextone);

        if (rightsError) {
            console.error("管理番号保存エラー:", rightsError);

            alert(
                "曲は追加できたけど、管理番号の保存に失敗したよ。"
                + "曲一覧の「管理番号」から登録してね。"
            );
        }
    }

    [
        "new-title",
        "new-title-reading",
        "new-artist",
        "new-artist-reading",
        "new-jasrac-code",
        "new-nextone-code"
    ].forEach(id => {
        if ($(id)) $(id).value = "";
    });

    alert("曲を追加したよ！🫧");

    await loadSongs();
});

// ===================================
// 曲編集
// ===================================

async function editSong(song) {
    if (!isAdmin) return;

    const newTitle = prompt("曲名", song.title);
    if (newTitle === null) return;

    const newTitleReading =
        prompt("曲名の読み方", song.titleReading);
    if (newTitleReading === null) return;

    const newArtist = prompt("アーティスト名", song.artist);
    if (newArtist === null) return;

    const newArtistReading =
        prompt("アーティスト名の読み方", song.artistReading);
    if (newArtistReading === null) return;

    if (
        ![
            newTitle,
            newTitleReading,
            newArtist,
            newArtistReading
        ].every(value => value.trim())
    ) {
        alert("空欄にはできないよ！");
        return;
    }

    const { error } = await supabaseClient
        .from("songs")
        .update({
            title: newTitle.trim(),
            title_reading: newTitleReading.trim(),
            artist: newArtist.trim(),
            artist_reading: newArtistReading.trim()
        })
        .eq("id", song.id);

    if (error) {
        console.error(error);
        alert("編集できませんでした");
        return;
    }

    alert("曲を編集したよ！🫧");

    await loadSongs();
}

// ===================================
// 曲削除
// ===================================

async function deleteSong(song) {
    if (!isAdmin) return;

    if (!confirm(`「${song.title}」を削除してもいい？`)) {
        return;
    }

    const { error } = await supabaseClient
        .from("songs")
        .delete()
        .eq("id", song.id);

    if (error) {
        console.error(error);
        alert("削除できませんでした");
        return;
    }

    alert("曲を削除したよ！🫧");

    await loadSongs();
}

// ===================================
// 管理番号編集
// ===================================

async function editSongRights(song) {
    if (!isAdmin) return;

    const { data, error } = await supabaseClient
        .from("song_rights")
        .select("*")
        .eq("song_id", song.id)
        .maybeSingle();

    if (error) {
        console.error(error);
        alert("管理番号を読み込めませんでした");
        return;
    }

    const jasrac = prompt(
        "JASRAC管理番号（空欄で登録解除）",
        data?.jasrac_code || ""
    );

    if (jasrac === null) return;

    const nextone = prompt(
        "NexTone管理番号（空欄で登録解除）",
        data?.nextone_code || ""
    );

    if (nextone === null) return;

    if (
        !jasrac.trim() &&
        !nextone.trim() &&
        data &&
        !confirm("この曲の管理番号を削除しますか？")
    ) {
        return;
    }

    const { error: saveError } = await saveSongRights(
        song.id,
        jasrac.trim(),
        nextone.trim()
    );

    if (saveError) {
        console.error(saveError);
        alert("管理番号を保存できませんでした");
        return;
    }

    alert("管理番号を保存したよ！🫧");

    await loadSongs();
}

// ===================================
// リクエスト送信
// YouTube URL対応・重複チェック
// ===================================

$("request-button")?.addEventListener("click", async () => {
    const title = $("request-title")?.value.trim() || "";
    const artist = $("request-artist")?.value.trim() || "";
    const message = $("request-message")?.value.trim() || "";
    const youtubeUrl =
        $("request-youtube-url")?.value.trim() || "";

    const result = $("request-message-display");

    if (!result) return;

    if (!title) {
        result.textContent = "曲名を入力してね！";
        return;
    }

    let safeYoutubeUrl = null;

    if (youtubeUrl) {
        try {
            const parsed = new URL(youtubeUrl);
            const host = parsed.hostname.toLowerCase();

            if (
                parsed.protocol !== "https:" ||
                ![
                    "youtube.com",
                    "www.youtube.com",
                    "m.youtube.com",
                    "youtu.be",
                    "www.youtu.be"
                ].includes(host)
            ) {
                throw new Error("invalid URL");
            }

            safeYoutubeUrl = parsed.href;

        } catch {
            result.textContent =
                "YouTubeのURLを正しく入力してね！";
            return;
        }
    }

    result.textContent = "確認中...";

    const { data: latestSongs, error: loadError } =
        await supabaseClient
            .from("songs")
            .select("title, artist");

    if (loadError) {
        console.error(loadError);
        result.textContent =
            "確認できませんでした。もう一度試してね。";
        return;
    }

    const requestedTitle = normalizeText(title);
    const requestedArtist = normalizeText(artist);

    const duplicate = latestSongs.some(song =>
        normalizeText(song.title) === requestedTitle &&
        (
            !requestedArtist ||
            normalizeText(song.artist) === requestedArtist
        )
    );

    if (duplicate) {
        result.textContent =
            "この曲はすでに歌える曲リストに登録されています！🫧";
        return;
    }

    const { error } = await supabaseClient
        .from("song_requests")
        .insert([{
            title,
            artist: artist || null,
            message: message || null,
            youtube_url: safeYoutubeUrl
        }]);

    if (error) {
        console.error(error);
        result.textContent =
            "送信できませんでした。もう一度試してね。";
        return;
    }

    [
        "request-title",
        "request-artist",
        "request-message",
        "request-youtube-url"
    ].forEach(id => {
        if ($(id)) $(id).value = "";
    });

    result.textContent =
        "リクエストありがとう！アメリに届けるね！🫧";
});

// ===================================
// 管理者用リクエスト一覧
// ===================================

async function loadRequests() {
    if (!isAdmin) return;

    const list = $("admin-request-list");
    if (!list) return;

    list.textContent = "読み込み中...";

    const { data, error } = await supabaseClient
        .from("song_requests")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        console.error(error);
        list.textContent =
            "リクエストを読み込めませんでした";
        return;
    }

    list.innerHTML = "";

    if (!data.length) {
        list.textContent =
            "現在リクエストはありません 🫧";
        return;
    }

    data.forEach(request => {
        const card = document.createElement("div");
        card.className = "song-card";

        const title = document.createElement("p");
        title.textContent = "曲名：" + request.title;

        const artist = document.createElement("p");
        artist.textContent =
            "アーティスト：" + (request.artist || "未入力");

        const message = document.createElement("p");
        message.textContent =
            "メッセージ：" + (request.message || "なし");

        const date = document.createElement("p");
        date.textContent =
            new Date(request.created_at).toLocaleString("ja-JP");

        card.append(title, artist, message);

        if (request.youtube_url) {
            const link = document.createElement("a");

            link.href = request.youtube_url;
            link.textContent = "YouTubeを開く ▶";
            link.target = "_blank";
            link.rel = "noopener noreferrer";

            card.appendChild(link);
        }

        card.appendChild(date);

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "対応済み・削除";

        deleteButton.addEventListener("click", async () => {
            if (!confirm("このリクエストを削除する？")) {
                return;
            }

            const { error: deleteError } = await supabaseClient
                .from("song_requests")
                .delete()
                .eq("id", request.id);

            if (deleteError) {
                console.error(deleteError);
                alert("削除できませんでした");
                return;
            }

            await loadRequests();
        });

        card.appendChild(deleteButton);
        list.appendChild(card);
    });
}

// ===================================
// 配信履歴作成
// ===================================

$("create-session-button")?.addEventListener("click", async () => {
    if (!isAdmin) return;

    const title = $("session-title")?.value.trim() || "";
    const date = $("session-date")?.value || "";
    const notes = $("session-notes")?.value.trim() || "";

    if (!title) {
        alert("配信タイトルを入力してね！");
        return;
    }

    const { error } = await supabaseClient
        .from("singing_sessions")
        .insert([{
            title,
            held_at: date || new Date().toISOString().slice(0, 10),
            notes: notes || null
        }]);

    if (error) {
        console.error(error);
        alert("配信を登録できませんでした");
        return;
    }

    [
        "session-title",
        "session-date",
        "session-notes"
    ].forEach(id => {
        if ($(id)) $(id).value = "";
    });

    alert("配信を登録したよ！🫧");

    await loadSessions();
});

// ===================================
// 配信履歴・曲検索・管理番号保存
// ===================================

async function loadSessions() {
    if (!isAdmin) return;

    const list = $("session-list");
    if (!list) return;

    list.textContent = "読み込み中...";

    const { data, error } = await supabaseClient
        .from("singing_sessions")
        .select("*")
        .order("held_at", { ascending: false });

    if (error) {
        console.error(error);
        list.textContent = "履歴を読み込めませんでした";
        return;
    }

    list.innerHTML = "";

    if (!data.length) {
        list.textContent =
            "まだ配信履歴がありません 🫧";
        return;
    }

    for (const session of data) {
        const card = document.createElement("div");
        card.className = "song-card";

        const heading = document.createElement("h3");
        heading.textContent = session.title;

        const date = document.createElement("p");
        date.textContent = "配信日：" + session.held_at;

        const notes = document.createElement("p");
        notes.textContent = "メモ：" + (session.notes || "なし");

        // 曲検索欄
        const songArea = document.createElement("div");

        const search = document.createElement("input");
        search.type = "search";
        search.placeholder = "曲名・アーティスト名で検索";
        search.setAttribute(
            "aria-label",
            "歌枠に追加する曲を検索"
        );

        const select = document.createElement("select");

        function refreshSessionSongOptions() {
            const keyword = normalizeText(search.value);

            select.innerHTML = "";

            const first = document.createElement("option");
            first.value = "";
            first.textContent = keyword
                ? "検索結果から曲を選択"
                : "歌った曲を選択";

            select.appendChild(first);

            songs.filter(song =>
                !keyword ||
                normalizeText(
                    song.title +
                    song.artist +
                    song.titleReading +
                    song.artistReading
                ).includes(keyword)
            ).forEach(song => {
                const option = document.createElement("option");

                option.value = song.id;
                option.textContent =
                    song.title + " / " + song.artist;

                select.appendChild(option);
            });
        }

        search.addEventListener(
            "input",
            refreshSessionSongOptions
        );

        refreshSessionSongOptions();

        // 曲追加ボタン
        const addButton = document.createElement("button");
        addButton.textContent = "この曲を追加";

        addButton.addEventListener("click", async () => {
            const selectedSong = songs.find(
                song => String(song.id) === select.value
            );

            if (!selectedSong) {
                alert("曲を選択してね！");
                return;
            }

            const { error: insertError } = await supabaseClient
                .from("singing_session_songs")
                .insert([{
                    session_id: session.id,
                    song_id: selectedSong.id,
                    song_title: selectedSong.title,
                    artist: selectedSong.artist,
                    jasrac_code: selectedSong.jasracCode || null,
                    nextone_code: selectedSong.nextoneCode || null
                }]);

            if (insertError) {
                console.error(insertError);
                alert("曲を追加できませんでした");
                return;
            }

            await loadSessions();
        });

        // 登録済み歌唱曲
        const trackList = document.createElement("div");

        const { data: tracks, error: trackError } =
            await supabaseClient
                .from("singing_session_songs")
                .select("*")
                .eq("session_id", session.id)
                .order("created_at", { ascending: true });

        if (trackError) {
            console.error(trackError);
            trackList.textContent =
                "歌唱曲を読み込めませんでした";

        } else {
            tracks.forEach(track => {
                const row = document.createElement("div");
                row.className = "session-track";

                const trackName = document.createElement("p");
                trackName.textContent =
                    track.song_title + " / " + (track.artist || "");

                const rights = document.createElement("p");
                rights.textContent =
                    "JASRAC：" + (track.jasrac_code || "未登録") +
                    "　NexTone：" + (track.nextone_code || "未登録");

                row.append(trackName, rights);

                const removeButton = document.createElement("button");
                removeButton.textContent = "削除";

                removeButton.addEventListener("click", async () => {
                    if (!confirm("この歌唱履歴を削除する？")) {
                        return;
                    }

                    const { error: removeError } =
                        await supabaseClient
                            .from("singing_session_songs")
                            .delete()
                            .eq("id", track.id);

                    if (removeError) {
                        console.error(removeError);
                        alert("削除できませんでした");
                        return;
                    }

                    await loadSessions();
                });

                row.appendChild(removeButton);
                trackList.appendChild(row);
            });
        }

        // 配信削除
        const deleteSessionButton =
            document.createElement("button");

        deleteSessionButton.textContent = "この配信を削除";

        deleteSessionButton.addEventListener("click", async () => {
            if (!confirm(
                `「${session.title}」を削除してもいい？`
            )) {
                return;
            }

            const { error: deleteError } = await supabaseClient
                .from("singing_sessions")
                .delete()
                .eq("id", session.id);

            if (deleteError) {
                console.error(deleteError);
                alert("削除できませんでした");
                return;
            }

            await loadSessions();
        });

        songArea.append(
            search,
            select,
            addButton,
            trackList
        );

        card.append(
            heading,
            date,
            notes,
            songArea,
            deleteSessionButton
        );

        list.appendChild(card);
    }
}

// ===================================
// ログイン状態・管理者表示
// ===================================

function updateLoginDisplay(session) {
    const userId = session?.user?.id;

    isLoggedIn = !!session;
    isAdmin = isLoggedIn && userId === ADMIN_UID;

    if (isAdmin) {
        if (addSongArea) addSongArea.style.display = "block";

        if (loginButton) loginButton.style.display = "none";
        if (logoutButton) logoutButton.style.display = "inline-block";

        if (loginMessage) {
            loginMessage.textContent =
                "管理者ログイン中！🫧";
        }

        const requestArea = $("admin-request-area");
        const sessionArea = $("admin-session-area");

        if (requestArea) requestArea.style.display = "block";
        if (sessionArea) sessionArea.style.display = "block";

        loadRequests();
        loadSessions();

    } else {
        if (addSongArea) addSongArea.style.display = "none";

        if (loginButton) {
            loginButton.style.display =
                isLoggedIn ? "none" : "inline-block";
        }

        if (logoutButton) {
            logoutButton.style.display =
                isLoggedIn ? "inline-block" : "none";
        }

        if (loginMessage) {
            loginMessage.textContent = isLoggedIn
                ? "ログイン中（管理者権限なし）"
                : "";
        }

        const requestArea = $("admin-request-area");
        const sessionArea = $("admin-session-area");

        if (requestArea) requestArea.style.display = "none";
        if (sessionArea) sessionArea.style.display = "none";

        if (!isLoggedIn && loginPassword) {
            loginPassword.value = "";
        }
    }

    updateSongs();
}

// ===================================
// ログイン状態確認
// ===================================

async function checkLoginStatus() {
    const { data, error } =
        await supabaseClient.auth.getSession();

    if (error) {
        console.error(
            "ログイン状態の確認に失敗:",
            error
        );

        updateLoginDisplay(null);
        return;
    }

    updateLoginDisplay(data.session);
}

supabaseClient.auth.onAuthStateChange(
    (event, session) => {
        updateLoginDisplay(session);
    }
);

// ===================================
// 管理者ログイン画面
// ===================================

adminOpenButton?.addEventListener("click", () => {
    if (!loginArea) return;

    loginArea.style.display =
        loginArea.style.display === "none"
            ? "block"
            : "none";
});

loginButton?.addEventListener("click", async () => {
    const email = loginEmail?.value.trim() || "";
    const password = loginPassword?.value || "";

    if (!email || !password) {
        if (loginMessage) {
            loginMessage.textContent =
                "入力欄を埋めてね！";
        }
        return;
    }

    if (loginMessage) {
        loginMessage.textContent = "ログイン中...";
    }

    const { error } = await supabaseClient.auth
        .signInWithPassword({
            email,
            password
        });

    if (error) {
        console.error(error);

        if (loginMessage) {
            loginMessage.textContent =
                "ログインできませんでした。";
        }

        return;
    }

    if (loginArea) {
        loginArea.style.display = "none";
    }
});

// ===================================
// ログアウト
// ===================================

logoutButton?.addEventListener("click", async () => {
    const { error } =
        await supabaseClient.auth.signOut();

    if (error) {
        console.error(error);
        alert("ログアウトできませんでした");
        return;
    }

    if (loginArea) {
        loginArea.style.display = "none";
    }
});

// ===================================
// TOPボタン
// ===================================

const backToTop = $("back-to-top");

backToTop?.addEventListener("click", () => {
    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
});

// ===================================
// 羽がふわふわ舞うアニメーション
// ===================================

function createFeather() {
    const container = $("feather-container");

    if (!container) return;

    // 動きを減らす設定の人には表示しない
    if (
        window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches
    ) {
        return;
    }

    const feather = document.createElement("span");

    feather.className = "feather";
    feather.textContent = "🪶";

    feather.style.left =
        Math.random() * 100 + "vw";

    feather.style.fontSize =
        (12 + Math.random() * 14) + "px";

    const duration = 10 + Math.random() * 12;

    feather.style.animationDuration =
        duration + "s";

    feather.style.setProperty(
        "--sway",
        (Math.random() * 160 - 80) + "px"
    );

    container.appendChild(feather);

    setTimeout(() => {
        feather.remove();
    }, duration * 1000);
}

setInterval(createFeather, 1800);

// ===================================
// 初期起動
// ===================================

loadSongs();
checkLoginStatus();