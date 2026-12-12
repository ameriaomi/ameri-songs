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
// 管理者設定
// ===================================

// 管理者アカウントのUID

const ADMIN_UID = "fdaed81d-e52b-46ff-bf70-73a089881f5b";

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

const sortOptionButtons = document.querySelectorAll(".sort-option");

const addSongButton = document.getElementById("add-song-button");

const loginEmail = document.getElementById("login-email");

const loginPassword = document.getElementById("login-password");

const loginButton = document.getElementById("login-button");

const logoutButton = document.getElementById("logout-button");

const loginMessage = document.getElementById("login-message");

const adminOpenButton = document.getElementById("admin-open-button");

const loginArea = document.getElementById("login-area");

const addSongArea = document.getElementById("add-song-area");


// ===================================
// 曲データ読み込み
// ===================================

async function loadSongs() {

    const { data, error } = await supabaseClient
        .from("songs")
        .select("*");

    if (error) {

        console.error("曲読み込みエラー:", error);

        songList.innerHTML =
            "<p>曲を読み込めませんでした 🫧</p>";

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
// 曲一覧更新
// ===================================

function updateSongs() {

    let filteredSongs = [...songs];

    // 検索

    const keyword = searchInput.value.trim().toLowerCase();

    if (keyword) {

        filteredSongs = filteredSongs.filter(song =>

            song.title.toLowerCase().includes(keyword) ||

            song.artist.toLowerCase().includes(keyword)

        );
    }


    // 並び替え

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

function displaySongs(songArray) {

    songList.innerHTML = "";

    if (songArray.length === 0) {

        songList.innerHTML =
            "<p>該当する曲が見つかりませんでした 🫧</p>";

        return;
    }


    songArray.forEach(song => {

        const card = document.createElement("div");

        card.classList.add("song-card");


        // 曲名

        const title = document.createElement("p");

        title.classList.add("song-title");

        title.textContent = song.title;


        // アーティスト名

        const artist = document.createElement("p");

        artist.classList.add("artist-name");

        artist.textContent = "Artist：" + song.artist;


        card.appendChild(title);

        card.appendChild(artist);


        // 管理者だけ編集・削除ボタンを表示

        if (isAdmin) {

            // 編集ボタン

            const editButton = document.createElement("button");

            editButton.textContent = "編集 ✏️";

            editButton.classList.add("edit-button");

            editButton.addEventListener("click", () => {

                editSong(song);

            });

            card.appendChild(editButton);


            // 削除ボタン

            const deleteButton = document.createElement("button");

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
// 並び替えメニュー
// ===================================

sortButton.addEventListener("click", () => {

    sortOptions.classList.toggle("open");

});


// 選択肢をクリック

sortOptionButtons.forEach(button => {

    button.addEventListener("click", () => {

        currentSort = button.dataset.value;


        sortOptionButtons.forEach(option => {

            option.classList.remove("active");

        });


        button.classList.add("active");


        sortButton.textContent = button.textContent.trim() + " 🫧";


        sortOptions.classList.remove("open");


        updateSongs();

    });

});


// メニュー外をクリックしたら閉じる

document.addEventListener("click", event => {

    if (
        !event.target.closest(".custom-select")
    ) {

        sortOptions.classList.remove("open");

    }

});


// ===================================
// 曲追加機能
// ===================================

addSongButton.addEventListener("click", async () => {

    if (!isAdmin) {

        alert("管理者のみ追加できます！");

        return;
    }


    const title = document.getElementById("new-title").value.trim();

    const titleReading = document.getElementById("new-title-reading").value.trim();

    const artist = document.getElementById("new-artist").value.trim();

    const artistReading = document.getElementById("new-artist-reading").value.trim();


    if (!title || !titleReading || !artist || !artistReading) {

        alert("すべて入力してね！");

        return;
    }


    const { error } = await supabaseClient
        .from("songs")
        .insert([{

            title: title,

            title_reading: titleReading,

            artist: artist,

            artist_reading: artistReading

        }]);


    if (error) {

        console.error("追加エラー:", error);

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
// 曲編集機能
// ===================================

async function editSong(song) {

    if (!isAdmin) {

        alert("管理者のみ編集できます！");

        return;
    }


    const newTitle = prompt("曲名を入力してね", song.title);

    if (newTitle === null) return;


    const newTitleReading = prompt(
        "曲名の読み方を入力してね",
        song.titleReading
    );

    if (newTitleReading === null) return;


    const newArtist = prompt(
        "アーティスト名を入力してね",
        song.artist
    );

    if (newArtist === null) return;


    const newArtistReading = prompt(
        "アーティスト名の読み方を入力してね",
        song.artistReading
    );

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

        console.error("編集エラー:", error);

        alert("編集できませんでした");

        return;
    }


    alert("曲を編集したよ！🫧");

    await loadSongs();

}


// ===================================
// 曲削除機能
// ===================================

async function deleteSong(song) {

    if (!isAdmin) {

        alert("管理者のみ削除できます！");

        return;
    }


    const confirmDelete = confirm(
        `「${song.title}」を削除してもいい？`
    );


    if (!confirmDelete) return;


    const { error } = await supabaseClient
        .from("songs")
        .delete()
        .eq("id", song.id);


    if (error) {

        console.error("削除エラー:", error);

        alert("削除できませんでした");

        return;
    }


    alert("曲を削除したよ！🫧");

    await loadSongs();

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

    } else {

        addSongArea.style.display = "none";

        loginButton.style.display = isLoggedIn ? "none" : "inline-block";

        logoutButton.style.display = isLoggedIn ? "inline-block" : "none";

        loginMessage.textContent = isLoggedIn
            ? "ログイン中（管理者権限なし）"
            : "";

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

    const { data, error } = await supabaseClient.auth.getSession();


    if (error) {

        console.error("ログイン状態の確認に失敗:", error);

        updateLoginDisplay(null);

        return;
    }


    updateLoginDisplay(data.session);

}


// ===================================
// ログイン状態の変化を監視
// ===================================

supabaseClient.auth.onAuthStateChange((event, session) => {

    updateLoginDisplay(session);

});


// ===================================
// Adminメニュー開閉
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


    const { data, error } = await supabaseClient.auth.signInWithPassword({

        email: email,

        password: password

    });


    if (error) {

        console.error("ログインエラー:", error);

        loginMessage.textContent = "ログインできませんでした。";

        return;
    }


    console.log("ログイン成功！", data.user);

    loginArea.style.display = "none";

});


// ===================================
// ログアウト
// ===================================

logoutButton.addEventListener("click", async () => {

    const { error } = await supabaseClient.auth.signOut();


    if (error) {

        console.error("ログアウトエラー:", error);

        return;
    }


    loginArea.style.display = "none";

});


// ===================================
// 初期起動
// ===================================

loadSongs();

checkLoginStatus();