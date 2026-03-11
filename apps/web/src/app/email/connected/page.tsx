"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function ConnectedContent(): React.ReactElement {
  const searchParams = useSearchParams();
  const status = searchParams.get("status");
  const message = searchParams.get("message");

  const isSuccess = status === "success";

  return (
    <main className="flex min-h-screen items-center justify-center p-8">
      <div className="mx-auto max-w-md text-center">
        {isSuccess ? (
          <>
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
              <svg className="h-8 w-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 className="mb-2 text-2xl font-bold text-gray-900">
              Email Connected!
            </h1>
            <p className="mb-6 text-gray-600">
              Your email account has been connected successfully. We&apos;ll start
              scanning for bank emails shortly.
            </p>
          </>
        ) : (
          <>
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
              <svg className="h-8 w-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <h1 className="mb-2 text-2xl font-bold text-gray-900">
              Connection Failed
            </h1>
            <p className="mb-6 text-gray-600">
              {message ?? "Something went wrong while connecting your email account. Please try again."}
            </p>
          </>
        )}

        <a
          href="/email"
          className="inline-block rounded-lg bg-gray-900 px-6 py-2 text-sm font-medium text-white hover:bg-gray-800"
        >
          Back to Email Connections
        </a>
      </div>
    </main>
  );
}

export default function EmailConnectedPage(): React.ReactElement {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><p>Loading...</p></div>}>
      <ConnectedContent />
    </Suspense>
  );
}
