{
  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs = {nixpkgs, ...}: let
    forAllSystems = nixpkgs.lib.genAttrs ["x86_64-linux" "aarch64-linux" "x86_64-darwin" "aarch64-darwin"];
  in {
    devShells = forAllSystems (system: let
      pkgs = nixpkgs.legacyPackages.${system};
    in {
      default = pkgs.mkShell {
        # typescript は 7 系で、tsc --lsp がエディタの言語サーバーを兼ねる
        packages = [pkgs.bun pkgs.typescript pkgs.biome];
        # commit のときに .githooks/pre-commit で Biome をかける
        shellHook = "git config core.hooksPath .githooks";
      };
    });
  };
}
