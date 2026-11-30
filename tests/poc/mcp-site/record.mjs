import { chromium } from '/agent/repos/elementor/node_modules/playwright-core/index.mjs';
import { execSync } from 'node:child_process';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:9400';
const OUT = '/opt/cursor/artifacts';
const TMP = '/tmp/clips';
const PAUSE = 900;
fs.mkdirSync( TMP, { recursive: true } );

const browser = await chromium.launch( { executablePath: '/usr/local/bin/google-chrome', args: [ '--no-sandbox' ] } );

async function clip( name, url, focusText, steps, { wait = 0 } = {} ) {
	const context = await browser.newContext( { viewport: { width: 1280, height: 720 }, recordVideo: { dir: TMP, size: { width: 1280, height: 720 } } } );
	const page = await context.newPage();
	const t0 = Date.now();
	page.setDefaultTimeout( 120000 );
	await page.goto( BASE + '/wp-admin/', { waitUntil: 'domcontentloaded' } );
	await page.goto( url, { waitUntil: 'load' } );
	if ( focusText ) {
		await page.getByText( focusText, { exact: true } ).first().scrollIntoViewIfNeeded();
		await page.evaluate( () => window.scrollBy( 0, -40 ) );
	}
	await page.waitForTimeout( wait + 1500 );
	const start = ( Date.now() - t0 ) / 1000;
	await page.waitForTimeout( 500 );
	await steps( page );
	await page.waitForTimeout( 1200 );
	await page.screenshot( { path: `${ OUT }/${ name }.png` } );
	const video = page.video();
	await context.close();
	const src = await video.path();
	execSync( `ffmpeg -y -loglevel error -ss ${ start.toFixed( 2 ) } -i ${ src } -c:v libx264 -pix_fmt yuv420p -an ${ OUT }/${ name }.mp4` );
	console.log( name, 'start', start.toFixed( 1 ), execSync( `ffprobe -v error -show_entries format=duration -of csv=p=0 ${ OUT }/${ name }.mp4` ).toString().trim() );
}

const click = async ( page, text, exact = true ) => {
	await page.getByText( text, { exact } ).first().click();
	await page.waitForTimeout( PAUSE );
};

const LANDING = BASE + '/lumen-landing/';
const KIT = BASE + '/build-your-kit/';

await clip( 'state-clip-pricing-toggle', LANDING, 'Simple pricing', async ( p ) => {
	await click( p, 'Yearly (save 20%)' );
	await p.waitForTimeout( 800 );
	await click( p, 'Monthly' );
} );

await clip( 'state-clip-filter-gallery', LANDING, 'Recent work', async ( p ) => {
	for ( const label of [ 'Design', 'Dev', 'Marketing', 'All' ] ) {
		await click( p, label );
	}
} );

await clip( 'state-clip-faq-accordion', LANDING, 'Questions', async ( p ) => {
	await click( p, 'Can I change plans later?' );
	await click( p, 'Expand all' );
	await click( p, 'Collapse all' );
} );

await clip( 'state-clip-wizard-progress', KIT, 'Get started', async ( p ) => {
	await click( p, 'Developer' );
	await click( p, 'Next' );
	await click( p, 'Next' );
	await click( p, 'Back' );
	await click( p, 'Back' );
} );

await clip( 'state-clip-cart-configurator', KIT, 'Configure your plan', async ( p ) => {
	await click( p, 'Analytics' );
	await click( p, 'Priority support' );
	await click( p, 'Extra storage' );
	await click( p, '+' );
	await click( p, '+' );
	await click( p, 'Reset' );
} );

await browser.close();
