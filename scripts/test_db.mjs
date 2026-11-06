import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://fjrmtatghphyytqjiltj.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_F9Dh1s2CYJKxtgKiGi0uRw__yKV_iJJ";

function isNewSupabaseApiKey(value) {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}

function createSupabaseFetch(supabaseKey) {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );

    if (init?.headers) {
      new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    }

    if (
      isNewSupabaseApiKey(supabaseKey) &&
      headers.get("Authorization") === `Bearer ${supabaseKey}`
    ) {
      headers.delete("Authorization");
    }

    headers.set("apikey", supabaseKey);
    return fetch(input, { ...init, headers });
  };
}

function makeClient() {
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    global: {
      fetch: createSupabaseFetch(SUPABASE_PUBLISHABLE_KEY),
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

async function run() {
  console.log("--- SUPABASE DATABASE INTEGRATION TEST ---");
  const clientA = makeClient();
  const emailA = `dfxtestuser_${Date.now()}@gmail.com`;
  const passwordA = "TestPass123!@#$";

  console.log("1. Registering User A:", emailA);
  const { data: signUpA, error: errSignUpA } = await clientA.auth.signUp({
    email: emailA,
    password: passwordA,
    options: {
      data: { full_name: "Test Trader A" },
    },
  });

  if (errSignUpA) {
    console.error("SignUp A failed:", errSignUpA.message);
    return;
  }
  console.log("User A created:", signUpA.user?.id);

  let sessionA = signUpA.session;
  if (!sessionA) {
    console.log(
      "Session not returned immediately (confirm email might be on). Attempting signInWithPassword...",
    );
    const { data: signInA, error: errSignInA } = await clientA.auth.signInWithPassword({
      email: emailA,
      password: passwordA,
    });
    if (errSignInA) {
      console.log("SignIn A note:", errSignInA.message);
    } else {
      sessionA = signInA.session;
    }
  }

  if (sessionA) {
    console.log("User A authenticated successfully!");

    // Test profile
    console.log("2. Testing Profile for User A...");
    const { data: profile, error: errProf } = await clientA
      .from("profiles")
      .select("*")
      .eq("id", signUpA.user.id)
      .maybeSingle();
    console.log("Profile result:", profile, errProf ? errProf.message : "OK");

    // Test account
    console.log("3. Testing Accounts table (User A creates account)...");
    const { data: acct, error: errAcct } = await clientA
      .from("accounts")
      .insert({
        name: "Main Prop Account",
        broker: "Apex Trader",
        account_type: "Prop Firm",
        currency: "USD",
        starting_balance: 50000,
        current_balance: 50000,
      })
      .select()
      .single();
    console.log("Account created:", acct?.id, errAcct ? errAcct.message : "OK");

    // Test trade
    console.log("4. Testing Trades table (User A creates trade)...");
    const { data: trade, error: errTrade } = await clientA
      .from("trades")
      .insert({
        account_id: acct?.id,
        symbol: "NQ",
        market: "Futures",
        direction: "Long",
        entry_price: 20500,
        exit_price: 20550,
        quantity: 2,
        risk_amount: 500,
        reward_amount: 1000,
        risk_reward_ratio: 2,
        pnl: 1000,
        outcome: "Win",
        setup: "Breakout",
        timeframe: "5m",
        session: "New York",
        tags: ["Futures", "Trend"],
        trade_date: "2026-10-13",
        notes: "Good execution on morning open",
      })
      .select()
      .single();
    console.log("Trade created:", trade?.id, errTrade ? errTrade.message : "OK");

    // Test Daily Journal
    console.log("5. Testing Daily Journals table...");
    const { data: journal, error: errJournal } = await clientA
      .from("daily_journals")
      .insert({
        journal_date: "2026-10-13",
        market_outlook: "Bullish Tech",
        goals: "Wait for 9:45 AM confirmation",
        emotional_state: "Disciplined",
        daily_pnl: 1000,
        confidence_level: 9,
        notes: "Followed execution rules perfectly",
      })
      .select()
      .single();
    console.log("Journal created:", journal?.id, errJournal ? errJournal.message : "OK");

    // Test Notes
    console.log("6. Testing Notes table...");
    const { data: note, error: errNote } = await clientA
      .from("notes")
      .insert({
        title: "Morning Checklist",
        content: "1. Check economic calendar\n2. Mark key levels\n3. Wait for session open",
        category: "Rules",
      })
      .select()
      .single();
    console.log("Note created:", note?.id, errNote ? errNote.message : "OK");

    // Test Storage Bucket
    console.log("7. Testing Storage Bucket trade-screenshots...");
    const testFile = new Blob(["sample-screenshot-bytes"], { type: "text/plain" });
    const storagePath = `${signUpA.user.id}/test-screenshot.txt`;
    const { data: uploadData, error: errUpload } = await clientA.storage
      .from("trade-screenshots")
      .upload(storagePath, testFile, { upsert: true });
    console.log("Upload result:", uploadData, errUpload ? errUpload.message : "OK");

    if (!errUpload) {
      const { data: signedUrlData, error: errSigned } = await clientA.storage
        .from("trade-screenshots")
        .createSignedUrl(storagePath, 3600);
      console.log(
        "Signed URL created:",
        signedUrlData?.signedUrl ? "SUCCESS" : "FAILED",
        errSigned ? errSigned.message : "OK",
      );

      await clientA.storage.from("trade-screenshots").remove([storagePath]);
      console.log("Test screenshot removed.");
    }

    // Test RLS Isolation with User B
    console.log("8. Testing Multi-User RLS Isolation (User B)...");
    const clientB = makeClient();
    const emailB = `dfxuserb_${Date.now()}@gmail.com`;
    const { data: signUpB, error: errSignUpB } = await clientB.auth.signUp({
      email: emailB,
      password: passwordA,
      options: { data: { full_name: "Test Trader B" } },
    });

    if (signUpB?.session) {
      console.log("User B authenticated! Testing if User B can read User A trades...");
      const { data: tradesSeenByB, error: errBTrades } = await clientB.from("trades").select("*");
      console.log(
        "User B seen trades count (MUST BE 0):",
        tradesSeenByB?.length,
        errBTrades ? errBTrades.message : "OK",
      );
      if (tradesSeenByB && tradesSeenByB.length === 0) {
        console.log(">>> VERIFIED: RLS ISOLATION CONFIRMED! User B cannot see User A trades.");
      } else {
        console.warn(">>> WARNING: RLS Isolation check failed!", tradesSeenByB);
      }

      const { data: accountsSeenByB } = await clientB.from("accounts").select("*");
      console.log("User B seen accounts count (MUST BE 0):", accountsSeenByB?.length);
    } else {
      console.log("User B requires email confirmation; skipping User B live query.");
    }

    // Cleanup User A created test records
    console.log("9. Cleaning up test records...");
    if (trade?.id) await clientA.from("trades").delete().eq("id", trade.id);
    if (journal?.id) await clientA.from("daily_journals").delete().eq("id", journal.id);
    if (note?.id) await clientA.from("notes").delete().eq("id", note.id);
    if (acct?.id) await clientA.from("accounts").delete().eq("id", acct.id);
    console.log("Cleanup finished!");
  } else {
    console.log("Email confirmation is currently active in the new Supabase project.");
    console.log("To allow instantaneous logins without email verification links during testing,");
    console.log(
      'disable "Confirm email" in Supabase Dashboard -> Authentication -> Providers -> Email.',
    );
  }

  console.log("--- TEST COMPLETED ---");
}

run().catch(console.error);
