// ===================================
// Supabase 接続設定
// ===================================

const SUPABASE_URL =
    "https://vueiuqrigukyfbapfjbc.supabase.co";

const SUPABASE_KEY =
    "sb_publishable_5aNzc84RaXvbB-GSewBq7Q_MEQVrcTe";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);


// ===================================
// 管理者設定
// ===================================

const ADMIN_UID =
    "fdaed81d-e52b-46ff-bf70-73a089881f5b";

let isAdmin = false;
let isLoggedIn = false;

let songs = [];
let currentSort = "added";


// ===================================
// HTML要素取得
// ===================================

const songList = document.getElementById("song-list");
const searchInput = document.getElementById("search-input");

const sortButton = document.getElementById("sort-button");
const sortOptions = document.getElementById("sort-options");

const sortOptionButtons =
    document.querySelectorAll(".sort-option");

const addSongButton =
    document.getElementById("add-song-button");

const loginEmail = document.getElementById("login-email");
const loginPassword = document.getElementById("login-password");

const loginButton = document.getElementById("login-button");
const logoutButton = document.getElementById("logout-button");

const loginMessage = document.getElementById("login-message");

const adminOpenButton =
    document.getElementById("admin-open-button");

const loginArea = document.getElementById("login-area");
const addSongArea = document.getElementById("add-song-area");


// ===================================
// 文字の正規化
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
        .select("*");

    if (error) {

        console.error("曲読み込みエラー:", error);

        songList.textContent =
            "曲を読み込めませんでした 🫧";

        return;

    }

    songs = data.map(song => ({

        id: song.id,
        title: song.title,
        titleReading: song.title_reading,
        artist: song.artist,
        artistReading: song.artist_reading,
        addedAt: song.added_at

    }));

    updateSongs();

}


// ===================================
// 曲一覧更新・検索・並び替え
// ===================================

function updateSongs() {

    let filteredSongs = [...songs];

    const keyword = normalizeText(searchInput.value);

    if (keyword) {

        filteredSongs = filteredSongs.filter(song => {

            return [

                song.title,
                song.titleReading,
                song.artist,
                song.artistReading

            ].some(value =>
                normalizeText(value).includes(keyword)
            );

        });

    }


    if (currentSort === "title") {

        filteredSongs.sort((a, b) =>
            a.titleReading.localeCompare(b.titleReading, "ja")
        );

    } else if (currentSort === "artist") {

        filteredSongs.sort((a, b) =>
            a.artistReading.localeCompare(b.artistReading, "ja")
        );

    } else if (currentSort === "added") {

        filteredSongs.sort((a, b) =>
            new Date(b.addedAt) - new Date(a.addedAt)
        );

    }

    displaySongs(filteredSongs);

}


// ===================================
// 曲表示
// ===================================

async function displaySongs(songArray) {

    songList.innerHTML = "";

    if (songArray.length === 0) {

        songList.textContent =
            "該当する曲が見つかりませんでした 🫧";

        return;

    }

    songArray.forEach(song => {

        const card = document.createElement("div");
        card.classList.add("song-card");

        const title = document.createElement("p");
        title.classList.add("song-title");
        title.textContent = song.title;

        const artist = document.createElement("p");
        artist.classList.add("artist-name");
        artist.textContent = "Artist：" + song.artist;

        card.appendChild(title);
        card.appendChild(artist);


        if (isAdmin) {

            const rightsButton =
                document.createElement("button");

            rightsButton.textContent = "管理番号 📝";

            rightsButton.addEventListener("click", () => {
                editSongRights(song);
            });

            card.appendChild(rightsButton);


            const editButton =
                document.createElement("button");

            editButton.textContent = "編集 ✏️";
            editButton.classList.add("edit-button");

            editButton.addEventListener("click", () => {
                editSong(song);
            });

            card.appendChild(editButton);


            const deleteButton =
                document.createElement("button");

            deleteButton.textContent = "削除 🗑️";
            deleteButton.classList.add("delete-button");

            deleteButton.addEventListener("click", () => {
                deleteSong(song);
            });

            card.appendChild(deleteButton);

        }

        songList.appendChild(card);

    });

}


// ===================================
// 検索機能
// ===================================

searchInput.addEventListener("input", updateSongs);


// ===================================
// 並び替え
// ===================================

sortButton.addEventListener("click", () => {

    sortOptions.classList.toggle("open");

});


sortOptionButtons.forEach(button => {

    button.addEventListener("click", () => {

        currentSort = button.dataset.value;

        sortOptionButtons.forEach(option => {
            option.classList.remove("active");
        });

        button.classList.add("active");

        sortButton.textContent =
            button.textContent.trim() + " 🫧";

        sortOptions.classList.remove("open");

        updateSongs();

    });

});


document.addEventListener("click", event => {

    if (!event.target.closest(".custom-select")) {
        sortOptions.classList.remove("open");
    }

});


// ===================================
// 曲追加
// ===================================

addSongButton.addEventListener("click", async () => {

    if (!isAdmin) return;

    const title =
        document.getElementById("new-title").value.trim();

    const titleReading =
        document.getElementById("new-title-reading").value.trim();

    const artist =
        document.getElementById("new-artist").value.trim();

    const artistReading =
        document.getElementById("new-artist-reading").value.trim();


    if (!title || !titleReading || !artist || !artistReading) {

        alert("すべて入力してね！");

        return;

    }


    const { error } = await supabaseClient
        .from("songs")
        .insert([{

            title,
            title_reading: titleReading,
            artist,
            artist_reading: artistReading

        }]);


    if (error) {

        console.error(error);
        alert("追加できませんでした");

        return;

    }


    document.getElementById("new-title").value = "";
    document.getElementById("new-title-reading").value = "";
    document.getElementById("new-artist").value = "";
    document.getElementById("new-artist-reading").value = "";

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

    const newArtist =
        prompt("アーティスト名", song.artist);

    if (newArtist === null) return;

    const newArtistReading =
        prompt("アーティスト名の読み方", song.artistReading);

    if (newArtistReading === null) return;


    if (
        !newTitle.trim() ||
        !newTitleReading.trim() ||
        !newArtist.trim() ||
        !newArtistReading.trim()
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

    const confirmed = confirm(
        `「${song.title}」を削除してもいい？`
    );

    if (!confirmed) return;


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
// JASRAC・NexTone管理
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


    if (!jasrac.trim() && !nextone.trim()) {

        if (!data) {
            alert("登録する管理番号がありません");
            return;
        }

        const confirmed = confirm(
            "この曲の管理番号を削除しますか？"
        );

        if (!confirmed) return;

        const { error: deleteError } = await supabaseClient
            .from("song_rights")
            .delete()
            .eq("song_id", song.id);

        if (deleteError) {
            console.error(deleteError);
            alert("削除できませんでした");
            return;
        }

    } else {

        const { error: saveError } = await supabaseClient
            .from("song_rights")
            .upsert({

                song_id: song.id,
                jasrac_code: jasrac.trim() || null,
                nextone_code: nextone.trim() || null,
                updated_at: new Date().toISOString()

            });

        if (saveError) {
            console.error(saveError);
            alert("保存できませんでした");
            return;
        }

    }

    alert("管理番号を保存したよ！🫧");

}


// ===================================
// 曲リクエスト送信
// ===================================

const requestButton =
    document.getElementById("request-button");

requestButton.addEventListener("click", async () => {

    const title =
        document.getElementById("request-title").value.trim();

    const artist =
        document.getElementById("request-artist").value.trim();

    const message =
        document.getElementById("request-message").value.trim();

    const result =
        document.getElementById("request-message-display");


    if (!title) {

        result.textContent = "曲名を入力してね！";
        return;

    }


    result.textContent = "確認中...";


    // 最新の曲一覧を取得

    const { data: latestSongs, error: loadError } =
        await supabaseClient
            .from("songs")
            .select("title, artist");

    if (loadError) {

        console.error(loadError);
        result.textContent = "確認できませんでした。もう一度試してね。";
        return;

    }


    // 重複チェック

    const requestedTitle = normalizeText(title);
    const requestedArtist = normalizeText(artist);

    const duplicate = latestSongs.some(song => {

        const sameTitle =
            normalizeText(song.title) === requestedTitle;

        const sameArtist =
            normalizeText(song.artist) === requestedArtist;

        return sameTitle && (
            !requestedArtist || sameArtist
        );

    });


    if (duplicate) {

        result.textContent =
            "この曲はすでに歌える曲リストに登録されています！🫧";

        return;

    }


    // リクエスト保存

    const { error } = await supabaseClient
        .from("song_requests")
        .insert([{

            title,
            artist: artist || null,
            message: message || null

        }]);


    if (error) {

        console.error(error);
        result.textContent =
            "送信できませんでした。もう一度試してね。";

        return;

    }


    document.getElementById("request-title").value = "";
    document.getElementById("request-artist").value = "";
    document.getElementById("request-message").value = "";

    result.textContent =
        "リクエストありがとう！アメリに届けるね！🫧";

});


// ===================================
// 管理者用リクエスト一覧
// ===================================

async function loadRequests() {

    if (!isAdmin) return;

    const list =
        document.getElementById("admin-request-list");

    list.textContent = "読み込み中...";


    const { data, error } = await supabaseClient
        .from("song_requests")
        .select("*")
        .order("created_at", { ascending: false });


    if (error) {

        console.error(error);
        list.textContent = "リクエストを読み込めませんでした";
        return;

    }


    list.innerHTML = "";

    if (data.length === 0) {

        list.textContent = "現在リクエストはありません 🫧";
        return;

    }


    data.forEach(request => {

        const card = document.createElement("div");
        card.classList.add("song-card");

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

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "対応済み・削除";

        deleteButton.addEventListener("click", async () => {

            if (!confirm("このリクエストを削除する？")) return;

            const { error } = await supabaseClient
                .from("song_requests")
                .delete()
                .eq("id", request.id);

            if (error) {
                console.error(error);
                alert("削除できませんでした");
                return;
            }

            await loadRequests();

        });

        card.append(title, artist, message, date, deleteButton);

        list.appendChild(card);

    });

}


// ===================================
// 配信履歴作成
// ===================================

const createSessionButton =
    document.getElementById("create-session-button");

createSessionButton.addEventListener("click", async () => {

    if (!isAdmin) return;

    const title =
        document.getElementById("session-title").value.trim();

    const date =
        document.getElementById("session-date").value;

    const notes =
        document.getElementById("session-notes").value.trim();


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


    document.getElementById("session-title").value = "";
    document.getElementById("session-date").value = "";
    document.getElementById("session-notes").value = "";

    alert("配信を登録したよ！🫧");

    await loadSessions();

});


// ===================================
// 配信履歴読み込み
// ===================================

async function loadSessions() {

    if (!isAdmin) return;

    const list =
        document.getElementById("session-list");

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

    if (data.length === 0) {

        list.textContent = "まだ配信履歴がありません 🫧";
        return;

    }


    for (const session of data) {

        const card = document.createElement("div");
        card.classList.add("song-card");

        const heading = document.createElement("h3");
        heading.textContent = session.title;

        const date = document.createElement("p");
        date.textContent = "配信日：" + session.held_at;

        const notes = document.createElement("p");
        notes.textContent = "メモ：" + (session.notes || "なし");

        const songArea = document.createElement("div");

        const select = document.createElement("select");

        const defaultOption = document.createElement("option");
        defaultOption.value = "";
        defaultOption.textContent = "歌った曲を選択";

        select.appendChild(defaultOption);


        songs.forEach(song => {

            const option = document.createElement("option");

            option.value = song.id;
            option.textContent =
                song.title + " / " + song.artist;

            select.appendChild(option);

        });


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


            const { error } = await supabaseClient
                .from("singing_session_songs")
                .insert([{

                    session_id: session.id,
                    song_id: selectedSong.id,
                    song_title: selectedSong.title,
                    artist: selectedSong.artist

                }]);


            if (error) {

                console.error(error);
                alert("曲を追加できませんでした");
                return;

            }

            await loadSessions();

        });


        const trackList = document.createElement("div");

        const { data: tracks, error: trackError } =
            await supabaseClient
                .from("singing_session_songs")
                .select("*")
                .eq("session_id", session.id)
                .order("created_at", { ascending: true });


        if (trackError) {

            console.error(trackError);

        } else {

            tracks.forEach(track => {

                const row = document.createElement("p");

                row.textContent =
                    track.song_title + " / " + (track.artist || "");

                const removeButton =
                    document.createElement("button");

                removeButton.textContent = "削除";

                removeButton.addEventListener("click", async () => {

                    if (!confirm("この歌唱履歴を削除する？")) return;

                    const { error } = await supabaseClient
                        .from("singing_session_songs")
                        .delete()
                        .eq("id", track.id);

                    if (error) {
                        console.error(error);
                        alert("削除できませんでした");
                        return;
                    }

                    await loadSessions();

                });

                row.appendChild(removeButton);
                trackList.appendChild(row);

            });

        }


        const deleteSessionButton =
            document.createElement("button");

        deleteSessionButton.textContent = "この配信を削除";

        deleteSessionButton.addEventListener("click", async () => {

            if (!confirm(
                `「${session.title}」を削除してもいい？`
            )) return;

            const { error } = await supabaseClient
                .from("singing_sessions")
                .delete()
                .eq("id", session.id);

            if (error) {
                console.error(error);
                alert("削除できませんでした");
                return;
            }

            await loadSessions();

        });


        songArea.append(select, addButton, trackList);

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
// ログイン表示更新
// ===================================

function updateLoginDisplay(session) {

    const userId = session?.user?.id;

    isLoggedIn = !!session;

    isAdmin = isLoggedIn && userId === ADMIN_UID;


    if (isAdmin) {

        addSongArea.style.display = "block";

        loginButton.style.display = "none";
        logoutButton.style.display = "inline-block";

        loginMessage.textContent = "管理者ログイン中！🫧";

        document.getElementById("admin-request-area")
            .style.display = "block";

        document.getElementById("admin-session-area")
            .style.display = "block";

        loadRequests();
        loadSessions();

    } else {

        addSongArea.style.display = "none";

        loginButton.style.display =
            isLoggedIn ? "none" : "inline-block";

        logoutButton.style.display =
            isLoggedIn ? "inline-block" : "none";

        loginMessage.textContent = isLoggedIn
            ? "ログイン中（管理者権限なし）"
            : "";

        document.getElementById("admin-request-area")
            .style.display = "none";

        document.getElementById("admin-session-area")
            .style.display = "none";

        if (!isLoggedIn) {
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

        console.error(error);
        updateLoginDisplay(null);
        return;

    }

    updateLoginDisplay(data.session);

}


// ===================================
// ログイン状態監視
// ===================================

supabaseClient.auth.onAuthStateChange(
    (event, session) => {
        updateLoginDisplay(session);
    }
);


// ===================================
// Adminメニュー
// ===================================

adminOpenButton.addEventListener("click", () => {

    loginArea.style.display =
        loginArea.style.display === "none"
            ? "block"
            : "none";

});


// ===================================
// ログイン
// ===================================

loginButton.addEventListener("click", async () => {

    const email = loginEmail.value.trim();
    const password = loginPassword.value;

    if (!email || !password) {

        loginMessage.textContent = "入力欄を埋めてね！";
        return;

    }

    loginMessage.textContent = "ログイン中...";


    const { data, error } =
        await supabaseClient.auth.signInWithPassword({

            email,
            password

        });


    if (error) {

        console.error(error);

        loginMessage.textContent =
            "ログインできませんでした。";

        return;

    }

    loginArea.style.display = "none";

});


// ===================================
// ログアウト
// ===================================

logoutButton.addEventListener("click", async () => {

    const { error } =
        await supabaseClient.auth.signOut();

    if (error) {

        console.error(error);
        return;

    }

    loginArea.style.display = "none";

});


// ===================================
// TOPボタン
// ===================================

const backToTop =
    document.getElementById("back-to-top");


window.addEventListener("scroll", () => {

    backToTop.style.display =
        window.scrollY > 350 ? "block" : "none";

});


backToTop.addEventListener("click", () => {

    window.scrollTo({

        top: 0,
        behavior: "smooth"

    });

});


// ===================================
// 初期起動
// ===================================

loadSongs();

checkLoginStatus();