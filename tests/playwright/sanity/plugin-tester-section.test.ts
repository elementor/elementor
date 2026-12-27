import { parallelTest as test } from '../parallelTest';
import { generatePluginTests } from './plugin-tester-generator';
import WpAdminPage from '../pages/wp-admin-page';

test.describe.configure( { mode: 'parallel' } );

test.describe( `Plugin tester tests: sections @plugin_tester_section`, () => {
	test.beforeAll( async ( { browser, apiRequests, workerStorageState, workerBaseURL }, testInfo ) => {
		const context = await browser.newContext( { storageState: workerStorageState, baseURL: workerBaseURL } );
		const page = await context.newPage();
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		await wpAdmin.setExperiments( { container: 'inactive' } );
		await context.close();
	} );

	test.afterAll( async ( { browser, apiRequests, workerStorageState, workerBaseURL }, testInfo ) => {
		const context = await browser.newContext( { storageState: workerStorageState, baseURL: workerBaseURL } );
		const page = await context.newPage();
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		await wpAdmin.resetExperiments();
		await context.close();
	} );

	generatePluginTests( 'sections' );
} );
