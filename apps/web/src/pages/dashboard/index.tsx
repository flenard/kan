import type { NextPageWithLayout } from "~/pages/_app";
import { getDashboardLayout } from "~/components/Dashboard";
import DashboardView from "~/views/dashboard";

const Dashboard: NextPageWithLayout = () => {
  return <DashboardView />;
};

Dashboard.getLayout = (page) => getDashboardLayout(page);

export default Dashboard;
