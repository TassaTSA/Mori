use crate::bot_state::BotState;
use crate::inventory::{Inventory, InventoryItem};
use crate::items::ItemInfo;
use crate::protocol::variant::{Variant, VariantList};
use crate::protocol::packet::GameUpdatePacket;
use crate::player::Player;
use crate::world::{Tile, World, WorldNpc, WorldObject};
use std::sync::{Arc, RwLock};

pub(super) struct BotProxy {
    pub req_tx: crossbeam_channel::Sender<crate::script_channel::ScriptRequest>,
    pub reply_rx: crossbeam_channel::Receiver<crate::script_channel::ScriptReply>,
    pub state: Arc<RwLock<BotState>>,
}

impl BotProxy {
    pub fn request(
        &self,
        req: crate::script_channel::ScriptRequest,
    ) -> mlua::Result<crate::script_channel::ScriptReply> {
        // 1. Cek apakah bot masih hidup saat mengirim perintah
        self.req_tx
            .send(req)
            .map_err(|_| mlua::Error::RuntimeError("Bot disconnected".into()))?;

        // 2. Cek apakah bot masih hidup saat menunggu balasan (mencegah panic)
        self.reply_rx
            .recv()
            .map_err(|_| mlua::Error::RuntimeError("Bot thread gone".into()))
    }
} // <--- PENUTUP impl BotProxy (Jangan sampai hilang)

pub(super) struct LuaWorld {
    pub world: Arc<World>,
    pub players: Arc<Vec<Player>>,
    pub local_net_id: u32,
    pub local_user_id: u32,
    pub local_name: String,
    pub local_pos: (f32, f32),
}

pub(super) struct LuaInventory(pub Inventory);
pub(super) struct LuaInventoryItem(pub InventoryItem);
pub(super) struct LuaPlayer(pub Player);
pub(super) struct LuaTile(pub Tile);
pub(super) struct LuaNetObject(pub WorldObject);
pub(super) struct LuaItemInfo(pub ItemInfo);
pub(super) struct LuaGameUpdatePacket(pub GameUpdatePacket);
pub(super) struct LuaVariant(pub Variant);
pub(super) struct LuaVariantList(pub VariantList);
pub(super) struct LuaLogin {
    pub mac: String,
}
pub(super) struct LuaNpc(pub WorldNpc);
