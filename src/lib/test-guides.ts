/** Only these six paths are generated. Keep the guide text on the server. */
export const guides = [
  {
    slug: "speedtest",
    name: "Download and upload speed test",
    title: "Download and Upload Speed Test",
    description:
      "Run a free speed test online. Measure download and upload speeds in Mbps, then estimate how long a file transfer will take on your connection.",
    intro:
      "How long will that backup take? Measure both directions and use the slower one to plan your next transfer.",
    task: "Get a repeatable result",
    steps: [
      "Pause other downloads and cloud backups. Plug in your laptop if power saving slows it down.",
      "Start the test and keep this tab visible. Watch the teal download reading, then the purple upload reading.",
      "Run it again on the same device and server. If results vary, use the middle of three readings as your baseline.",
    ],
    question: "How do Mbps translate to file transfer time?",
    answer:
      "Internet plans use megabits per second. File sizes usually use megabytes. Multiply the file size in MB by eight and divide by your measured Mbps to estimate seconds. At 20 Mbps upload, a 100 MB video takes about 40 seconds to send under ideal conditions. Overhead and the receiving service can extend that time.",
    followUp: "Which number matters for my work?",
    detail:
      "Use download for receiving files and watching video. Upload matters when you send recordings or share your camera. A call that breaks up during a backup may also point to extra delay under load. Check ping and jitter before changing plans.",
    link: "/methodology",
    linkLabel: "How SignalPulse calculates Mbps",
  },
  {
    slug: "wifi-speed-test",
    name: "WiFi speed test",
    title: "WiFi Speed Test by Room",
    description:
      "Compare WiFi speed near your router and in another room. Check download, upload and latency to narrow down coverage issues and slow internet.",
    intro:
      "Check whether the slow spot is in your room, on your wireless network, or farther along the connection.",
    task: "Compare two rooms",
    steps: [
      "Connect to your usual WiFi and turn off mobile data for the comparison. Start a few steps from the router.",
      "Take a reading, then move to the spot where calls drop or streams pause. Use the same device and network.",
      "Repeat the first reading. A second strong result near the router makes a location problem easier to spot.",
    ],
    question: "Why does the bedroom test look different?",
    answer:
      "Walls, furniture and nearby networks can affect your wireless link. If download falls or jitter rises only in one room, try moving the router into the open or repositioning a mesh node between the router and that room. Retest from the same chair after each change.",
    followUp: "What if every room is slow?",
    detail:
      "Compare with a wired device on the same router if you can. If Ethernet is steady, focus on wireless coverage or interference. If both struggle, pause other traffic and try again later. This browser test measures the internet path through WiFi. It cannot read radio signal strength.",
    link: "/ping-test",
    linkLabel: "Check WiFi latency without a large download",
  },
  {
    slug: "internet-speed-test-philippines",
    name: "Philippines internet speed test",
    title: "Philippines Internet Speed Test",
    description:
      "Check your fiber, prepaid WiFi or mobile internet in the Philippines. Compare busy and quiet hours and explore Philippine ISP destinations by city.",
    intro:
      "Test your connection in the Philippines, then compare the times you work, stream or play at home.",
    task: "Compare busy and quiet hours",
    steps: [
      "Choose one device and one place. Note your city, plan and whether you are using fiber, prepaid home WiFi or mobile data.",
      "Test during a quiet period and again during your usual evening use. Keep the same test destination for both runs.",
      "Open test history in this browser. Compare the readings across several days before treating an evening drop as a pattern.",
    ],
    question: "Does the nearest Philippine server give the best ping?",
    answer:
      "A route from Cagayan de Oro to a nearby city can pass through a more distant exchange. Routing and congestion affect the round trip. The Philippine directory lets you explore network destinations by city, while the browser test here uses the active test server shown above.",
    followUp: "How should I compare different connections?",
    detail:
      "For a fair comparison of home fiber and a mobile hotspot, use the same laptop and destination at roughly the same time. Record each connection separately. A result describes that path at that moment. Choosing a provider in the directory cannot show the speed its subscribers receive.",
    link: "/servers",
    linkLabel: "Explore the Philippine server directory",
  },
  {
    slug: "ping-test",
    name: "Ping and jitter test",
    title: "Ping Test for Latency and Jitter",
    description:
      "Measure browser ping and jitter in milliseconds with a 15-second HTTP test. Look for latency spikes that can interrupt games and voice calls.",
    intro:
      "Check how quickly your connection responds during a short series of requests, without a large file transfer.",
    task: "Track down a delay",
    steps: [
      "Stop large transfers and run a quiet baseline. Keep this tab visible for the full 15 seconds.",
      "Compare the average with the highest response time. A brief spike can disappear into an otherwise low average.",
      "Try again during a call or upload. If the delay rises only then, pause background syncing or limit its bandwidth.",
    ],
    question: "How can low ping still feel laggy?",
    answer:
      "Ping here is the average round trip for an HTTP request. Jitter describes how much consecutive timings differ. A steady delay is easier for a voice app to handle than bursts of late audio. Look at jitter and the highest reading alongside the average.",
    followUp: "Will this match the ping in my game?",
    detail:
      "The game may use a different region, network route and protocol. These requests include browser and server work. They do not use ICMP. A failed request can have several causes and cannot establish packet loss. For occasional freezes, try a longer session.",
    link: "/stability",
    linkLabel: "Monitor latency for up to five minutes",
  },
  {
    slug: "globe-speed-test",
    name: "Globe internet speed test",
    title: "Globe Internet Speed Test",
    description:
      "Test a Globe fiber or home WiFi connection. Compare wired and wireless speeds, check your upload rate and collect useful details for troubleshooting.",
    intro:
      "Use your Globe connection for this independent SignalPulse test. The measurement runs between this browser and the displayed test server.",
    task: "Check your Globe home connection",
    steps: [
      "Confirm that this device is connected to your Globe router. On a phone, turn off mobile data so the test stays on home WiFi.",
      "For fiber, test over Ethernet if possible. For a SIM-based home router, keep the router in one position for the first pair of tests.",
      "Compare a quiet reading with one taken when the household is online. Note the upload rate if calls freeze while others send files.",
    ],
    question: "Is the slowdown on my Globe line or inside my home?",
    answer:
      "If a wired reading is close to the speed on your plan but the usual WiFi reading is much lower, test beside the router before contacting support. On a cellular home router, Ethernet only removes the WiFi hop. The router still depends on its mobile connection.",
    followUp: "What information helps when reporting a problem?",
    detail:
      "Keep the time, plan speed, device, connection type and test destination with your readings. Describe which applications were affected. SignalPulse is independent of Globe and cannot inspect your account, line settings or plan limits.",
    link: "/wifi-speed-test",
    linkLabel: "Compare coverage around your home",
  },
  {
    slug: "smart-speed-test",
    name: "Smart internet speed test",
    title: "Smart Internet Speed Test",
    description:
      "Test Smart mobile data or pocket WiFi. Compare phone and hotspot performance, check latency on the move and understand the data used by a test.",
    intro:
      "Check your Smart mobile connection in one place, then see what changes when you share it with a laptop.",
    task: "Separate mobile data from tethering",
    steps: [
      "Check your data allowance first. For a direct phone test, disable WiFi and confirm Smart is the active data SIM on a dual-SIM phone.",
      "Test while stationary. Note the network indicator on the phone and leave it in the same spot when enabling its hotspot.",
      "Connect a single laptop to the hotspot and test again. Keep other devices disconnected while comparing the two readings.",
    ],
    question: "Why is my hotspot slower than my phone?",
    answer:
      "A tethered laptop also uses a local wireless link to the phone. If the phone tests well but the laptop lags, move them closer and pause system updates on the laptop. If both slow down, try the same test in a different position or at another time.",
    followUp: "How can I check a prepaid connection with less data?",
    detail:
      "A full speed test can use about 170 MB plus overhead. If you only need to check responsiveness, use the short ping test. SignalPulse is independent of Smart and cannot check your remaining data, identify your radio band or verify your promo.",
    link: "/ping-test",
    linkLabel: "Run a low-data ping test",
  },
] as const;

export type Guide = (typeof guides)[number];
