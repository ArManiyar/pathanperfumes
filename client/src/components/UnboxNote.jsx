import { Icon } from "./Icons.jsx";
import { useStore } from "../store/Store.jsx";

const days = (n) => `${n} ${n === 1 ? "day" : "days"}`;

/**
 * "Kindly record a video when you open the parcel": shown at checkout above Place order and again on the order-placed
 * page. The days come from the owner's return rules (Admin › Store design › Business & policies), the same ones the
 * shipping and returns page and the order emails state, so the three never disagree.
 */
export default function UnboxNote({ className = "" }) {
  const { settings } = useStore();
  const biz = settings?.business || {};
  return (
    <div className={`unbox ${className}`.trim()} role="note" aria-labelledby="unbox-t">
      <b id="unbox-t"><span className="unbox-ic" aria-hidden="true"><Icon name="video" size={18} /></span>Kindly record a video when you open the parcel</b>
      <p>Start filming before you break the seal and keep going until every bottle is checked. If anything is damaged, leaking or not what you ordered, WhatsApp us the video{biz.damageReportDays ? ` within ${days(biz.damageReportDays)} of delivery` : ""} for a replacement or a full refund.</p>
      <p className="unbox-ret"><Icon name="refresh" size={16} />
        <span>{biz.returnDays > 0 ? <>Easy returns within {days(biz.returnDays)} of delivery.</> : <>Damaged, leaking or wrong items are always covered.</>}
          {settings?.legalReady && <> <a href="#returns">How returns work</a></>}</span></p>
    </div>
  );
}
