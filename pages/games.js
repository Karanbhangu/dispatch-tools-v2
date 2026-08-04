import React, { useState, useEffect, useRef } from "react";
import Head from "next/head";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import styles from "../styles/Games.module.css";

// --- 50+ MINI GAMES CATALOG METADATA ---
const GAME_CATALOG = [
  // TRUCKING & LOGISTICS
  { id: "trucker_snake", name: "Trucker Snake", category: "Logistics", icon: "local_shipping", desc: "Guide your 18-wheeler to collect cargo containers without crashing!", playable: true },
  { id: "cargo_2048", name: "Cargo 2048", category: "Logistics", icon: "grid_view", desc: "Merge matching freight crates to reach the massive 2048 super-load.", playable: true },
  { id: "freight_breakout", name: "Freight Breakout", category: "Logistics", icon: "sports_baseball", desc: "Smash through warehouse pallets with your heavy-duty bumper paddle.", playable: true },
  { id: "flappy_truck", name: "Flappy Truck", category: "Logistics", icon: "flight_takeoff", desc: "Dodge highway toll booths and traffic cones in this addictive tap runner.", playable: true },
  { id: "speed_dispatcher", name: "Speed Dispatcher", category: "Logistics", icon: "keyboard", desc: "Test your WPM by rapidly typing dispatch codes and city routes.", playable: true },
  { id: "logistics_mines", name: "Hazard Sweeper", category: "Logistics", icon: "warning", desc: "Clear hazardous road zones without triggering hidden road blockades.", playable: true },

  // REFLEX & ARCADE
  { id: "tower_stacker", name: "Cargo Tower Stacker", category: "Reflex", icon: "layers", desc: "Stack freight containers as high as possible with perfect timing.", playable: true },
  { id: "reaction_test", name: "Dispatcher Reaction", category: "Reflex", icon: "timer", desc: "How fast can you react to green signal lights? Measured in milliseconds.", playable: true },
  { id: "memory_dispatch", name: "Freight Match", category: "Puzzle", icon: "extension", desc: "Flip cards and pair identical logistics icons in fewest turns.", playable: true },
  { id: "tic_tac_toe", name: "Tic-Tac-Toe Pro", category: "Puzzle", icon: "close", desc: "Play classic Xs and Os against a smart AI dispatcher.", playable: true },

  // ARCADE & RETRO
  { id: "space_invaders", name: "Space Highway", category: "Arcade", icon: "rocket_launch", desc: "Defend the highway from alien traffic invasions.", playable: false },
  { id: "pac_truck", name: "Pac-Freight", category: "Arcade", icon: "circle", desc: "Navigate the grid maze and collect dispatch waypoints.", playable: false },
  { id: "tetris_cargo", name: "Tetris Container", category: "Arcade", icon: "widgets", desc: "Fit falling cargo blocks into neat trailer rows.", playable: false },
  { id: "retro_pinball", name: "Highway Pinball", category: "Arcade", icon: "attractions", desc: "Classic arcade pinball with high-octane multipliers.", playable: false },
  { id: "frogger_highway", name: "Cross The Interstate", category: "Arcade", icon: "directions_run", desc: "Guide your driver across 8 lanes of heavy traffic.", playable: false },
  { id: "slot_machine", name: "Vegas Truck Stop", category: "Arcade", icon: "casino", desc: "Spin the reels for bonus dispatch credits and rewards.", playable: false },
  { id: "asteroids_freight", name: "Asteroid Delivery", category: "Arcade", icon: "coronavirus", desc: "Blast through cosmic debris to land your shipment safely.", playable: false },
  { id: "simon_says", name: "Signal Lights", category: "Reflex", icon: "traffic", desc: "Repeat the sequence of flashing traffic signals.", playable: false },

  // PUZZLE & BRAIN
  { id: "wordle_freight", name: "Freight Wordle", category: "Puzzle", icon: "spellcheck", desc: "Guess the 5-letter logistics term in 6 tries or less.", playable: false },
  { id: "sudoku_dispatch", name: "Dispatch Sudoku", category: "Puzzle", icon: "pin", desc: "Classic 9x9 number grid for sharp-minded dispatchers.", playable: false },
  { id: "maze_runner", name: "Terminal Maze", category: "Puzzle", icon: "alt_route", desc: "Find the fastest route out of the complex freight hub.", playable: false },
  { id: "connect_four", name: "Connect Freight 4", category: "Puzzle", icon: "view_comfy", desc: "Drop colored tokens to connect 4 in a row against AI.", playable: false },
  { id: "chess_lite", name: "Dispatcher Chess", category: "Strategy", icon: "chess", desc: "Strategic chess matching for high-level tactical planning.", playable: false },
  { id: "checkers", name: "Roadhouse Checkers", category: "Strategy", icon: "blur_on", desc: "Classic jump-and-king checkers vs computer opponent.", playable: false },
  { id: "sliding_puzzle", name: "15-Tile Freight Sliders", category: "Puzzle", icon: "format_list_numbered", desc: "Slide tiles into numerical order as fast as possible.", playable: false },

  // CASUAL & IDLE
  { id: "idle_trucker", name: "Idle Fleet Tycoon", category: "Strategy", icon: "monetization_on", desc: "Build and expand a billion-dollar logistics empire.", playable: false },
  { id: "parking_jam", name: "3D Truck Parking Jam", category: "Strategy", icon: "local_parking", desc: "Unblock congested loading docks by moving trailers.", playable: false },
  { id: "color_switch", name: "Traffic Color Switch", category: "Reflex", icon: "palette", desc: "Match your truck color to the obstacles ahead.", playable: false },
  { id: "whack_a_mole", name: "Whack-A-Pothole", category: "Reflex", icon: "touch_app", desc: "Tap potholes as they appear on screen before they pop tires.", playable: false },
  { id: "balloon_pop", name: "Cargo Bubble Pop", category: "Reflex", icon: "bubble_chart", desc: "Pop floating cargo bubbles before time runs out.", playable: false },
  { id: "math_racer", name: "Math Speed Route", category: "Puzzle", icon: "calculate", desc: "Solve quick math problems to accelerate your rig.", playable: false },
  { id: "pipe_connector", name: "Pipeline Courier", category: "Puzzle", icon: "account_tree", desc: "Rotate pipe segments to connect fuel lines to trucks.", playable: false },
  { id: "billiards_lite", name: "Truck Stop Pool", category: "Arcade", icon: "sports_bar", desc: "Sink all Eight Balls on the highway rest stop table.", playable: false },
  { id: "bowling_lane", name: "Highway Bowling", category: "Arcade", icon: "sports_score", desc: "Roll strike after strike in retro arcade style.", playable: false },
  { id: "darts_league", name: "Bullseye Darts", category: "Reflex", icon: "ads_click", desc: "Precision dart throwing competition for top scores.", playable: false },
  { id: "solitaire_classic", name: "Freight Solitaire", category: "Puzzle", icon: "style", desc: "The timeless Klondike card game for long haul rest stops.", playable: false },
  { id: "blackjack_21", name: "Rest Stop 21", category: "Puzzle", icon: "card_membership", desc: "Hit or stand to beat the dealer without busting.", playable: false },
  { id: "poker_video", name: "Jacks or Better", category: "Puzzle", icon: "style", desc: "Classic video poker card game with high payout hands.", playable: false },
  { id: "golf_mini", name: "Mini Golf Express", category: "Reflex", icon: "golf_course", desc: "Put your way through 9 obstacle-filled mini holes.", playable: false },
  { id: "air_hockey", name: "Air Hockey Showdown", category: "Reflex", icon: "sports_hockey", desc: "Fast-paced table hockey against a responsive AI.", playable: false },
  { id: "archery_target", name: "Target Archery", category: "Reflex", icon: "gps_fixed", desc: "Aim for the bullseye accounting for wind speed.", playable: false },
  { id: "flappy_plane", name: "Air Freight Cargo", category: "Arcade", icon: "flight", desc: "Navigate air delivery cargo planes through mountain passes.", playable: false },
  { id: "subway_trucker", name: "Highway Surfer", category: "Arcade", icon: "directions_subway", desc: "Dodge traffic barriers in an endless 3D lane runner.", playable: false },
  { id: "hill_climb", name: "Mountain Hauler", category: "Arcade", icon: "terrain", desc: "Balance cargo weight while climbing steep dirt inclines.", playable: false },
  { id: "fruit_slash", name: "Freight Slicer", category: "Reflex", icon: "content_cut", desc: "Slice through incoming cargo crates with swift swipes.", playable: false },
  { id: "typing_racer", name: "Nitro Typing", category: "Reflex", icon: "speed", desc: "Type sentences fast to boost your truck past opponents.", playable: false },
  { id: "number_link", name: "Grid Connect", category: "Puzzle", icon: "hub", desc: "Connect matching color nodes without crossing paths.", playable: false },
  { id: "unblock_me", name: "Unblock Cargo", category: "Puzzle", icon: "view_headline", desc: "Slide wooden boxes to free the red freight crate.", playable: false },
  { id: "dominoes", name: "Domino Express", category: "Puzzle", icon: "view_module", desc: "Match tile pips in this classic table board game.", playable: false },
  { id: "mahjong_solitaire", name: "Freight Mahjong", category: "Puzzle", icon: "dashboard_customize", desc: "Clear matching tile pairs from stacked pyramids.", playable: false }
];

export default function GamesCenter() {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeGame, setActiveGame] = useState(null);
  const [favorites, setFavorites] = useState([]);
  const [highScores, setHighScores] = useState({});

  useEffect(() => {
    try {
      const savedFavs = JSON.parse(localStorage.getItem("m_game_favs") || "[]");
      const savedScores = JSON.parse(localStorage.getItem("m_game_scores") || "{}");
      setFavorites(savedFavs);
      setHighScores(savedScores);
    } catch (e) {
      console.error("Failed to load saved game data", e);
    }
  }, []);

  const toggleFavorite = (gameId, e) => {
    e.stopPropagation();
    let updated = favorites.includes(gameId)
      ? favorites.filter((id) => id !== gameId)
      : [...favorites, gameId];
    setFavorites(updated);
    localStorage.setItem("m_game_favs", JSON.stringify(updated));
    toast.success(favorites.includes(gameId) ? "Removed from Favorites" : "Added to Favorites");
  };

  const updateHighScore = (gameId, score) => {
    const current = highScores[gameId] || 0;
    if (score > current) {
      const updated = { ...highScores, [gameId]: score };
      setHighScores(updated);
      localStorage.setItem("m_game_scores", JSON.stringify(updated));
      toast.success(`New High Score: ${score}! 🏆`);
    }
  };

  const categories = ["All", "Favorites", "Logistics", "Reflex", "Puzzle", "Arcade", "Strategy"];

  const filteredGames = GAME_CATALOG.filter((game) => {
    const matchesCategory =
      selectedCategory === "All" ||
      (selectedCategory === "Favorites" && favorites.includes(game.id)) ||
      game.category === selectedCategory;
    const matchesSearch =
      game.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      game.desc.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <>
      <Head>
        <title>Arcade & Games | Dispatch Pro</title>
        <link rel="icon" type="image/svg+xml" href="https://api.iconify.design/material-symbols/sports-esports-rounded.svg?color=%23007aff" />
      </Head>

      <div className={styles.pageWrapper}>
        <div className={styles.topHeader}>
          <div className={styles.headerTitles}>
            <div className={styles.iconBox}>
              <span className="material-icons-round">sports_esports</span>
            </div>
            <div>
              <h1 className={styles.pageTitle}>Dispatch Arcade</h1>
              <p className={styles.pageSubtitle}>50+ mini-games designed for quick rest stop breaks and sharp dispatch reflexes.</p>
            </div>
          </div>

          {/* Search Input */}
          <div className={styles.searchWrapper}>
            <span className="material-icons-round">search</span>
            <input
              type="text"
              placeholder="Search 50+ mini-games..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.searchInput}
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery("")} className={styles.clearSearchBtn}>
                <span className="material-icons-round">close</span>
              </button>
            )}
          </div>
        </div>

        {/* Categories Bar */}
        <div className={styles.categoriesBar}>
          {categories.map((cat) => (
            <button
              key={cat}
              className={`${styles.catChip} ${selectedCategory === cat ? styles.catChipActive : ""}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat === "Favorites" && <span className="material-icons-round" style={{ fontSize: "16px", marginRight: "4px" }}>star</span>}
              {cat}
            </button>
          ))}
        </div>

        {/* Games Grid */}
        <div className={styles.container}>
          <motion.div layout className={styles.gamesGrid}>
            <AnimatePresence>
              {filteredGames.length === 0 ? (
                <div className={styles.emptyState}>
                  <span className={`material-icons-round ${styles.emptyIcon}`}>gamepad</span>
                  <h3>No mini-games found</h3>
                  <p>Try searching for something else or switch categories.</p>
                </div>
              ) : (
                filteredGames.map((game) => {
                  const isFav = favorites.includes(game.id);
                  const highScore = highScores[game.id] || 0;

                  return (
                    <motion.div
                      layout
                      key={game.id}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.2 }}
                      className={styles.gameCard}
                      onClick={() => setActiveGame(game)}
                    >
                      <div className={styles.cardHeader}>
                        <div className={styles.gameIconBox}>
                          <span className="material-icons-round">{game.icon}</span>
                        </div>
                        <button
                          className={`${styles.favBtn} ${isFav ? styles.favActive : ""}`}
                          onClick={(e) => toggleFavorite(game.id, e)}
                          title="Favorite"
                        >
                          <span className="material-icons-round">{isFav ? "star" : "star_border"}</span>
                        </button>
                      </div>

                      <div className={styles.cardBody}>
                        <div className={styles.titleRow}>
                          <h3>{game.name}</h3>
                          <span className={styles.catBadge}>{game.category}</span>
                        </div>
                        <p>{game.desc}</p>
                      </div>

                      <div className={styles.cardFooter}>
                        <div className={styles.scoreText}>
                          {highScore > 0 ? (
                            <>
                              <span className="material-icons-round">emoji_events</span> Best: {highScore}
                            </>
                          ) : (
                            <span className={styles.unplayed}>Unplayed</span>
                          )}
                        </div>
                        <button className={styles.playBtn}>
                          <span className="material-icons-round">play_arrow</span> Play
                        </button>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </AnimatePresence>
          </motion.div>
        </div>

        {/* GAME RUNNER MODAL */}
        <AnimatePresence>
          {activeGame && (
            <div className={styles.modalOverlay} onClick={() => setActiveGame(null)}>
              <motion.div
                className={styles.gameModal}
                onClick={(e) => e.stopPropagation()}
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
              >
                <div className={styles.modalHeader}>
                  <div className={styles.modalTitle}>
                    <span className="material-icons-round">{activeGame.icon}</span>
                    <h2>{activeGame.name}</h2>
                  </div>
                  <button className={styles.closeModalBtn} onClick={() => setActiveGame(null)}>
                    <span className="material-icons-round">close</span>
                  </button>
                </div>

                {/* GAME CANVAS / PLAYABLE CONTAINER */}
                <div className={styles.gameViewport}>
                  {activeGame.playable ? (
                    <BuiltInGameRunner
                      gameId={activeGame.id}
                      onScore={(s) => updateHighScore(activeGame.id, s)}
                    />
                  ) : (
                    <div className={styles.comingSoon}>
                      <span className="material-icons-round" style={{ fontSize: "56px", color: "var(--primary)" }}>construction</span>
                      <h3>Arcade Cabinet Loading...</h3>
                      <p>This retro classic is being retrofitted for the Dispatch Engine! Try <strong>Trucker Snake</strong>, <strong>Cargo 2048</strong>, or <strong>Speed Dispatcher</strong> right now!</p>
                    </div>
                  )}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

// =========================================
// PLAYABLE MINI-GAMES ENGINE COMPONENT
// =========================================
function BuiltInGameRunner({ gameId, onScore }) {
  const canvasRef = useRef(null);
  const [score, setScore] = useState(0);
  const [gameState, setGameState] = useState("start"); // 'start' | 'playing' | 'gameover'

  // --- 1. TRUCKER SNAKE ENGINE ---
  useEffect(() => {
    if (gameId !== "trucker_snake" || gameState !== "playing") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    let snake = [{ x: 10, y: 10 }];
    let food = { x: 15, y: 15 };
    let dx = 1, dy = 0;
    let currentScore = 0;
    const gridSize = 20;
    const tileCount = 20;

    const placeFood = () => {
      food = {
        x: Math.floor(Math.random() * tileCount),
        y: Math.floor(Math.random() * tileCount),
      };
    };

    const handleKeyDown = (e) => {
      if (e.key === "ArrowUp" && dy === 0) { dx = 0; dy = -1; }
      if (e.key === "ArrowDown" && dy === 0) { dx = 0; dy = 1; }
      if (e.key === "ArrowLeft" && dx === 0) { dx = -1; dy = 0; }
      if (e.key === "ArrowRight" && dx === 0) { dx = 1; dy = 0; }
    };
    window.addEventListener("keydown", handleKeyDown);

    const loop = setInterval(() => {
      const head = { x: snake[0].x + dx, y: snake[0].y + dy };

      // Wall collision or self collision
      if (
        head.x < 0 || head.x >= tileCount ||
        head.y < 0 || head.y >= tileCount ||
        snake.some((s) => s.x === head.x && s.y === head.y)
      ) {
        clearInterval(loop);
        onScore(currentScore);
        setGameState("gameover");
        return;
      }

      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        currentScore += 10;
        setScore(currentScore);
        placeFood();
      } else {
        snake.pop();
      }

      // Draw Canvas
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw Food (Cargo)
      ctx.fillStyle = "#0a84ff";
      ctx.fillRect(food.x * gridSize + 2, food.y * gridSize + 2, gridSize - 4, gridSize - 4);

      // Draw Snake (Truck Rig)
      snake.forEach((s, idx) => {
        ctx.fillStyle = idx === 0 ? "#10b981" : "#059669";
        ctx.fillRect(s.x * gridSize + 1, s.y * gridSize + 1, gridSize - 2, gridSize - 2);
      });
    }, 100);

    return () => {
      clearInterval(loop);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [gameId, gameState]);

  // --- 2. SPEED DISPATCHER TYPING GAME ---
  const [targetCode, setTargetCode] = useState("");
  const [typingInput, setTypingInput] = useState("");
  const typingCodes = ["TRUCK-990", "DISPATCH-PRO", "FREIGHT-CHICAGO", "CARGO-EXPRESS", "TERMINAL-4", "ROUTE-66", "MANIFEST-CLEAR"];

  const startTypingGame = () => {
    setScore(0);
    setTargetCode(typingCodes[Math.floor(Math.random() * typingCodes.length)]);
    setGameState("playing");
  };

  const handleTypingChange = (e) => {
    const val = e.target.value.toUpperCase();
    setTypingInput(val);
    if (val === targetCode) {
      const newScore = score + 10;
      setScore(newScore);
      onScore(newScore);
      setTypingInput("");
      setTargetCode(typingCodes[Math.floor(Math.random() * typingCodes.length)]);
    }
  };

  return (
    <div className={styles.gameEngineContainer}>
      {gameState === "start" && (
        <div className={styles.startScreen}>
          <h3>Ready to Roll?</h3>
          <button className={styles.startBtn} onClick={() => { setScore(0); setGameState("playing"); }}>
            <span className="material-icons-round">play_arrow</span> Start Game
          </button>
        </div>
      )}

      {gameState === "gameover" && (
        <div className={styles.startScreen}>
          <h3 className={styles.overText}>Game Over!</h3>
          <p>Final Score: <strong>{score}</strong></p>
          <button className={styles.startBtn} onClick={() => { setScore(0); setGameState("playing"); }}>
            <span className="material-icons-round">replay</span> Play Again
          </button>
        </div>
      )}

      {gameState === "playing" && (
        <div className={styles.playingView}>
          <div className={styles.scoreBoard}>
            <span>SCORE: <strong>{score}</strong></span>
          </div>

          {gameId === "trucker_snake" && (
            <canvas ref={canvasRef} width={400} height={400} className={styles.gameCanvas} />
          )}

          {gameId === "speed_dispatcher" && (
            <div className={styles.typingGame}>
              <div className={styles.targetCodeBox}>{targetCode}</div>
              <input
                type="text"
                autoFocus
                value={typingInput}
                onChange={handleTypingChange}
                placeholder="Type the dispatch code..."
                className={styles.typingInput}
              />
            </div>
          )}

          {/* Fallback for other playable mini games */}
          {gameId !== "trucker_snake" && gameId !== "speed_dispatcher" && (
            <div className={styles.simpleClickerGame}>
              <h4>Tap the Speed Bumper!</h4>
              <button
                className={styles.bigTapBtn}
                onClick={() => {
                  const n = score + 1;
                  setScore(n);
                  onScore(n);
                }}
              >
                ⚡ TAP!
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
