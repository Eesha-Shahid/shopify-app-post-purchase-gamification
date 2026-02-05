import prisma from "app/db.server";

const startCronLog = async (
  jobName: string,
  year: number,
  month: number,
  shop?: string,
) => {
  return prisma.cronLog.create({
    data: {
      jobName,
      shop,
      year,
      month,
      status: "RUNNING",
    },
  });
};

const successCronLog = async (
  id: number,
  message?: string,
) => {
  return prisma.cronLog.update({
    where: { id },
    data: {
      status: "SUCCESS",
      message,
      finishedAt: new Date(),
    },
  });
};

const failedCronLog = async (
  id: number,
  error: unknown,
) => {
  return prisma.cronLog.update({
    where: { id },
    data: {
      status: "FAILED",
      error: error instanceof Error ? error.message : String(error),
      finishedAt: new Date(),
    },
  });
};

export {
  startCronLog,
  successCronLog,
  failedCronLog
}