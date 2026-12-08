import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center gap-4 py-12 text-center">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="text-gray-600">
        There is no published page at this address.
      </p>
      <Link href="/" className={buttonVariants()}>
        Go to the home page
      </Link>
    </div>
  );
}
