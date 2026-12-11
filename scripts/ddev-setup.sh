#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PRO_COMPOSE_FILE="$ROOT_DIR/.ddev/docker-compose.pro.local.yaml"
ADMIN_USER="admin"
ADMIN_PASSWORD="password"
WP_CONFIG_WAIT_MAX_ATTEMPTS=30
WP_CONFIG_WAIT_SLEEP_SECONDS=1

is_pro_checkout() {
	[[ -f "$1/elementor-pro.php" && -d "$1/assets/js" ]]
}

pro_candidates() {
	local branch orca_pro_dir
	branch="$(git -C "$ROOT_DIR" branch --show-current)"
	orca_pro_dir="$(dirname "$(dirname "$ROOT_DIR")")/elementor-pro"

	[[ -n "${ELEMENTOR_PRO_PATH:-}" ]] && echo "$ELEMENTOR_PRO_PATH"

	if [[ -d "$orca_pro_dir" ]]; then
		for dir in "$orca_pro_dir"/*/; do
			[[ "$(git -C "$dir" branch --show-current 2>/dev/null)" == "$branch" ]] && echo "${dir%/}"
		done
		for dir in "$orca_pro_dir"/*/; do
			echo "${dir%/}"
		done
	fi

	echo "$ROOT_DIR/../elementor-pro"
}

resolve_pro_path() {
	local candidate
	while read -r candidate; do
		if is_pro_checkout "$candidate"; then
			(cd "$candidate" && pwd)
			return
		fi
	done < <(pro_candidates)
}

write_pro_mount() {
	local pro_path="$1"
	cat > "$PRO_COMPOSE_FILE" <<-YAML
		services:
		  web:
		    volumes:
		      - "$pro_path:/var/www/html/.ddev-wp/wp-content/plugins/elementor-pro"
	YAML
}

mount_config() {
	cat "$PRO_COMPOSE_FILE" 2>/dev/null || true
}

primary_url() {
	ddev exec printenv DDEV_PRIMARY_URL
}

wait_for_wp_config() {
	local wp_config="$ROOT_DIR/.ddev-wp/wp-config.php"
	local attempt=0

	while (( attempt < WP_CONFIG_WAIT_MAX_ATTEMPTS )); do
		if [[ -s "$wp_config" ]]; then
			return 0
		fi
		sleep "$WP_CONFIG_WAIT_SLEEP_SECONDS"
		attempt=$(( attempt + 1 ))
	done

	echo "Timed out waiting for a non-empty $wp_config" >&2
	return 1
}

configure_wordpress() {
	local constant
	local wp_config="$ROOT_DIR/.ddev-wp/wp-config.php"

	wait_for_wp_config
	sed -i.bak '/#ddev-generated/d' "$wp_config" && rm -f "$wp_config.bak"
	for constant in WP_DEBUG WP_DEBUG_LOG SCRIPT_DEBUG ELEMENTOR_SHOW_HIDDEN_EXPERIMENTS; do
		ddev wp config set "$constant" true --raw
	done
	ddev wp config set WP_DEBUG_DISPLAY false --raw
}

active_theme_is_valid() {
	ddev wp eval 'echo wp_get_theme()->exists() ? "1" : "0";' 2>/dev/null | tail -1
}

ensure_theme() {
	if ! ddev wp theme is-installed hello-elementor >/dev/null 2>&1; then
		ddev wp theme install hello-elementor
	fi
	if [[ "$(active_theme_is_valid)" != "1" ]]; then
		ddev wp theme activate hello-elementor
	fi
}

ensure_permalink_structure() {
	# Only set it when WordPress still has the default (plain) structure, so a
	# developer who changed it for testing keeps their choice across reruns.
	if [[ -z "$(ddev wp option get permalink_structure 2>/dev/null | tail -1)" ]]; then
		ddev wp rewrite structure '/%postname%/'
	fi
}

prepare_mount_points() {
	# Docker creates missing bind-mount parents as root on Linux, which breaks wp-cli.
	local plugins_dir="$ROOT_DIR/.ddev-wp/wp-content/plugins"
	mkdir -p "$plugins_dir/elementor" "$ROOT_DIR/.ddev-wp/wp-content/mu-plugins"
	[[ -f "$PRO_COMPOSE_FILE" ]] && mkdir -p "$plugins_dir/elementor-pro"
	return 0
}

install_wordpress() {
	if ! ddev wp core is-installed >/dev/null 2>&1; then
		ddev wp core download --skip-content --force
		ddev wp core install \
			--url="$(primary_url)" \
			--title="Elementor $(basename "$ROOT_DIR")" \
			--admin_user="$ADMIN_USER" \
			--admin_password="$ADMIN_PASSWORD" \
			--admin_email="$ADMIN_USER@example.com" \
			--skip-email
	fi

	configure_wordpress
	ensure_theme
	ensure_permalink_structure
}

activate_plugins() {
	local plugins=(elementor)
	[[ -f "$PRO_COMPOSE_FILE" ]] && plugins+=(elementor-pro)
	ddev wp plugin activate "${plugins[@]}"
}

main() {
	cd "$ROOT_DIR"

	local pro_path previous_mount_config
	previous_mount_config="$(mount_config)"
	pro_path="$(resolve_pro_path || true)"
	if [[ -n "$pro_path" ]]; then
		echo "Mounting Elementor Pro from: $pro_path"
		write_pro_mount "$pro_path"
	else
		echo "No built Elementor Pro checkout found; starting Core only."
		rm -f "$PRO_COMPOSE_FILE"
	fi

	prepare_mount_points
	if [[ "$(mount_config)" == "$previous_mount_config" ]]; then
		ddev start
	else
		ddev restart
	fi
	install_wordpress
	activate_plugins

	echo "Ready: $(primary_url)/wp-admin ($ADMIN_USER / $ADMIN_PASSWORD)"
}

main "$@"
