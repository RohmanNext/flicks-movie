import App from './app';

const appInstance = new App();
const expressApp = appInstance.getExpressApp();

if (!process.env.VERCEL && require.main === module) {
  appInstance.start();
}

export default expressApp;
